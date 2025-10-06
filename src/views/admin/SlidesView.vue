<script setup>
import { ref, onMounted, computed, nextTick } from 'vue'
import { supabase } from '@/lib/supabase.js'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const rows = ref([])
const loading = ref(true)
const saving = ref(false)
const errorMsg = ref('')
const infoMsg = ref('')

const modalOpen = ref(false)
const editingRow = ref(null)
const draft = ref({})
const savingEdit = ref(false)
const firstInputRef = ref(null)

function openEdit(row) {
  editingRow.value = row
  draft.value = {
    file_title: row.file_title,
    order_index: row.order_index ?? 0,
    duration_sec: row.duration_sec ?? 10,
    starts_at: row.starts_at ? new Date(row.starts_at).toISOString().slice(0,16) : '',
    ends_at:   row.ends_at   ? new Date(row.ends_at).toISOString().slice(0,16)   : '',
  }
  modalOpen.value = true
  nextTick(() => firstInputRef.value?.focus())
}

function closeEdit() {
  modalOpen.value = false
  editingRow.value = null
  draft.value = {}
}

async function saveEditModal() {
  // validate
  const start = draft.value.starts_at ? new Date(draft.value.starts_at) : null
  const end   = draft.value.ends_at   ? new Date(draft.value.ends_at)   : null
  if (start && end && end < start) {
    errorMsg.value = '"Date to be removed" must be after "Starts at".'
    return
  }

  savingEdit.value = true
  errorMsg.value = ''
  infoMsg.value = ''
  try {
    const payload = {
      file_title: draft.value.file_title?.trim() || '(untitled)',
      order_index: Number(draft.value.order_index) || 0,
      duration_sec: Number(draft.value.duration_sec) || 10,
      starts_at: start ? start.toISOString() : null,
      ends_at: end ? end.toISOString() : null,
      never_delete: !end,
      is_published: !start || start <= new Date(),
    }
    const { error } = await supabase.from('slideshow')
      .update(payload)
      .eq('id', editingRow.value.id)
    if (error) throw error
    infoMsg.value = 'Slide updated.'
    await fetchSlides()
    closeEdit()
  } catch (e) {
    errorMsg.value = e.message || String(e)
  } finally {
    savingEdit.value = false
  }
}

const fetchSlides = async () => {
  loading.value = true
  errorMsg.value = ''
  const { data, error } = await supabase
    .from('slideshow')
    .select('id,file_title,order_index,duration_sec,starts_at,ends_at,is_published,created_at')
    .order('order_index', { ascending: true, nullsFirst: true })
    .order('created_at', { ascending: true })
  if (error) errorMsg.value = error.message
  rows.value = data || []
  loading.value = false
}

onMounted(fetchSlides)

const fmtDate = (iso) => {
  if (!iso) return 'N/A'
  const d = new Date(iso)
  return d.toLocaleString()
}

const startEdit = (row) => {
  editingId.value = row.id
  draft.value = {
    file_title: row.file_title,
    order_index: row.order_index ?? 0,
    duration_sec: row.duration_sec ?? 10,
    starts_at: draft.value.starts_at ? new Date(draft.value.starts_at).toISOString() : null,
    ends_at:   draft.value.ends_at   ? new Date(draft.value.ends_at).toISOString()   : null,
    never_delete: !draft.value.ends_at,
    is_published: !draft.value.starts_at || new Date(draft.value.starts_at) <= new Date(),

  }
}

const cancelEdit = () => {
  editingId.value = null
  draft.value = {}
}

const saveEdit = async (id) => {
  errorMsg.value = ''
  infoMsg.value = ''

  // --- validate first (no saving flag yet) ---
  const start = draft.value.starts_at ? new Date(draft.value.starts_at) : null
  const end   = draft.value.ends_at   ? new Date(draft.value.ends_at)   : null
  if (start && end && end < start) {
    errorMsg.value = '"Date to be removed" must be after "Starts at".'
    return
  }

  saving.value = true
  try {
    const payload = {
      file_title: draft.value.file_title?.trim() || '(untitled)',
      order_index: Number(draft.value.order_index) || 0,
      duration_sec: Number(draft.value.duration_sec) || 10,
      starts_at: start ? start.toISOString() : null,
      ends_at: end ? end.toISOString() : null,
      // auto flags
      never_delete: !end,
      is_published: !start || start <= new Date(),
    }

    const { error } = await supabase.from('slideshow').update(payload).eq('id', id)
    if (error) throw error

    infoMsg.value = 'Slide updated.'
    await fetchSlides()
    cancelEdit()
  } catch (e) {
    errorMsg.value = e.message || String(e)
  } finally {
    saving.value = false
  }
}


const togglePublish = async (row) => {
  saving.value = true
  errorMsg.value = ''
  try {
    const { error } = await supabase
      .from('slideshow')
      .update({ is_published: !row.is_published })
      .eq('id', row.id)
    if (error) throw error
    await fetchSlides()
  } catch (e) {
    errorMsg.value = e.message || String(e)
  } finally {
    saving.value = false
  }
}

const delRow = async (row) => {
  if (!confirm(`Delete "${row.file_title}" ?`)) return
  saving.value = true
  errorMsg.value = ''
  try {
    const { error } = await supabase.from('slideshow').delete().eq('id', row.id)
    if (error) throw error
    await fetchSlides()
  } catch (e) {
    errorMsg.value = e.message || String(e)
  } finally {
    saving.value = false
  }
}

/* ------------ Drag & Drop reorder ------------- */
const onDragStart = (idx) => draggingIndex.value = idx
const onDragOver = (e) => e.preventDefault()
const onDrop = async (idx) => {
  const from = draggingIndex.value
  const to = idx
  draggingIndex.value = null
  if (from === null || from === to) return

  // 1) Reorder in-memory
  const moved = rows.value.splice(from, 1)[0]
  rows.value.splice(to, 0, moved)

  // 2) Recompute order_index 0..n
  const updates = rows.value.map((r, i) => ({ id: r.id, order_index: i }))

  // 3) Persist with individual UPDATEs (no upsert)
  saving.value = true
  errorMsg.value = ''
  try {
    await Promise.all(
      updates.map(u =>
        supabase.from('slideshow').update({ order_index: u.order_index }).eq('id', u.id)
      )
    )
    infoMsg.value = 'Order updated.'
    await fetchSlides()
  } catch (e) {
    console.error(e)
    errorMsg.value = e.message || String(e)
  } finally {
    saving.value = false
  }
}


const sortedRows = computed(() => rows.value) // already sorted by query, DnD maintains it
</script>

<template>
  <section class="panel">
    <h2>Slides</h2>

    <p v-if="loading">Loading…</p>
    <p v-if="errorMsg" class="err">❌ {{ errorMsg }}</p>
    <p v-if="infoMsg" class="ok">✅ {{ infoMsg }}</p>

    <div v-if="!loading" class="table">
      <div class="thead">
        <div class="col-title">Title</div>
        <div class="col-title col-order">Order</div>
        <div class="col-title col-dur">Duration</div>
        <div class="col-title col-date">Date added</div>
        <div class="col-title col-date">Date to be removed</div>
        <div class="col-title col-pub">Published</div>
        <div class="col-title col-actions">Actions</div>
      </div>

      <div
        v-for="(r, i) in sortedRows"
        :key="r.id"
        class="row"
        draggable="true"
        @dragstart="onDragStart(i)"
        @dragover="onDragOver"
        @drop="onDrop(i)"
      >
        <!-- Title -->
        <div class="col-text">
          <template v-if="editingId === r.id">
            <input v-model="draft.file_title" 
              @keydown.enter.prevent="saveEdit(r.id)"
              @keydown.esc.prevent="cancelEdit"
            />

          </template>
          <template v-else>{{ r.file_title }}</template>
        </div>

        <!-- Order -->
        <div class="col-text col-order">
          <template v-if="editingId === r.id">
            <input v-model.number="draft.order_index" type="number" style="width:80px" 
                  @keydown.enter.prevent="saveEdit(r.id)"
                  @keydown.esc.prevent="cancelEdit"
            />
          </template>
          <template v-else>{{ r.order_index ?? 0 }}</template>
        </div>

        <!-- Duration -->
        <div class="col-text col-dur">
          <template v-if="editingId === r.id">
            <input v-model.number="draft.duration_sec" type="number" style="width:80px" 
              @keydown.enter.prevent="saveEdit(r.id)"
              @keydown.esc.prevent="cancelEdit"
            />
          </template>
          <template v-else>{{ r.duration_sec }}s</template>
        </div>

        <!-- Date added -->
        <div class="col-text col-date">
          <div class="col-date">
              <template v-if="editingId === r.id">
                <input
                  v-model="draft.starts_at"
                  type="datetime-local"
                  @keydown.enter.prevent="saveEdit(r.id)"
                  @keydown.esc.prevent="cancelEdit"
                />
            </template>
            <template v-else>{{ fmtDate(r.starts_at) }}</template>
          </div>
        </div>

        <!-- Date to be removed -->
        <div class="col-text col-date">
          <template v-if="editingId === r.id">
            <input
              v-model="draft.ends_at"
              type="datetime-local"
              @keydown.enter.prevent="saveEdit(r.id)"
              @keydown.esc.prevent="cancelEdit"
            />
          </template>
          <template v-else>{{ fmtDate(r.ends_at) }}</template>
        </div>

        <!-- Published -->
        <div class="col-text col-pub">
          <span :class="r.is_published ? 'pill yes' : 'pill no'">
            {{ r.is_published ? 'Yes' : 'No' }}
          </span>
        </div>

        <!-- Actions -->
        <div class="col-actions">
          <template v-if="editingId === r.id">
            <button class="btn sm primary" :disabled="saving" @click="saveEdit(r.id)">Save</button>
            <button class="btn sm" :disabled="saving" @click="cancelEdit">Cancel</button>
          </template>
          <template v-else>
            <button class="btn sm" @click="openEdit(r)">Edit</button>
            <button class="btn sm" @click="togglePublish(r)">{{ r.is_published ? 'Unpublish' : 'Publish' }}</button>
            <button class="btn sm danger" @click="delRow(r)">Delete</button>
            <span class="drag-hint" title="Drag row to reorder">⋮⋮</span>
          </template>
        </div>
      </div>
    </div>
    
  </section>
  <!-- Edit Modal -->
  <div v-if="modalOpen" class="modal-overlay" @click.self="closeEdit" @keydown.esc="closeEdit" tabindex="-1">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Edit slide">
      <h3>Edit slide</h3>

      <div class="form">
        <label>Title
          <input ref="firstInputRef"
                v-model="draft.file_title"
                @keydown.enter.prevent="saveEditModal" />
        </label>

        <label>Order
          <input type="number"
                v-model.number="draft.order_index"
                @keydown.enter.prevent="saveEditModal" />
        </label>

        <label>Duration (sec)
          <input type="number"
                v-model.number="draft.duration_sec"
                @keydown.enter.prevent="saveEditModal" />
        </label>

        <label>Starts at
          <input type="datetime-local"
                v-model="draft.starts_at"
                @keydown.enter.prevent="saveEditModal" />
        </label>

        <label>Date to be removed
          <input type="datetime-local"
                v-model="draft.ends_at"
                @keydown.enter.prevent="saveEditModal" />
        </label>
      </div>

      <div class="modal-actions">
        <button class="btn" @click="closeEdit">Cancel</button>
        <button class="btn primary" :disabled="savingEdit" @click="saveEditModal">
          {{ savingEdit ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </div>
  </div>
  
</template>

<style scoped>
.panel { background: #737373; padding:18px; border-radius:16px; }
h2 { margin:0 0 12px 0; }
.table { width:100%; }
.thead, .row { display:grid; grid-template-columns: 1fr 100px 120px 220px 220px 110px 220px; gap:12px; align-items:center; }
.thead { padding:10px 10px; font-weight:700; color:#bfccff; border-bottom:1px solid #1f2937; }
.row { 
  padding: 10px;
  border: 1px solid #000000;
  background: #a2a2a2;
  border-radius: 12px;
  color: #000;
  margin: 5px 0;
}
.row[draggable="true"] { cursor:grab; }
.row:active { cursor:grabbing; }
input { width:auto; 
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid #000000;
    background: #efefef;
    color: #000000 !important; 
  }
.pill { padding:4px 8px; border-radius:999px; font-size:12px; }
.pill.yes { background:#064e3b; color:#bbf7d0; }
.pill.no { background:#7f1d1d; color:#fecaca; }
.btn { padding:8px 10px; border-radius:10px; border:1px solid #334155; background:#0b1222; color:#e5edff; cursor:pointer; font-family: "Outfit", sans-serif; }
.btn:hover { border-color:#475569; }
.btn.sm { padding:6px 8px; font-size:12px; }
.btn.primary { background:#efcc23; color:#111; border-color:#efcc23; font-weight:700; width: 100%; }
.btn.danger { border-color:#7f1d1d; color:#fecaca; }
.drag-hint { 
  opacity:.5; 
  padding:0 6px; 
  user-select:none; 
  color: #000000;
  font-size: 25px;
}
.err { color:#fecaca; margin:8px 0; }
.ok { color:#bbf7d0; margin:8px 0; }
h2, p, input, label{
  color: #fff;
  font-family: "Outfit", sans-serif;
}

.col-title {
  font-family: "Outfit", sans-serif;
}
.col-actions {
  display: flex;
  gap: 8px;
  width: auto;
  align-items: center;
}

.modal {
  position: absolute;
  width: 100%;
  max-width: 650px;
  background: #fff;
  border-radius: 12px;
  padding: 24px;
  box-shadow: rgba(0, 0, 0, 0.35) 0px 5px 15px;
  color: #000;
  font-family: 'Outfit', 'sans-serif';
  top: 100px;
  left: 50%;
  transform: translate(-50%);
}

.modal .form {
  display: flex;
  flex-direction: column;
  align-items: self-start;
  gap: 10px;
}

.modal-actions {
  display: flex;
  gap: 10px;
  margin-top: 20px;
  width: 100%;
}

.modal .form label {
  color: #000;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.col-text {
  font-family: "Outfit", sans-serif;
}
@media (max-width: 1200px) {
  .thead, .row { grid-template-columns: 1fr 70px 90px 180px 180px 90px 200px; }
}
@media (max-width: 900px) {
  .thead, .row { grid-template-columns: 1fr 60px 80px 160px 160px 80px 1fr; }
}
</style>
