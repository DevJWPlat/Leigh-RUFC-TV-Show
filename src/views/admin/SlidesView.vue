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

/* ---------- Modal edit state ---------- */
const modalOpen = ref(false)
const editingRow = ref(null)
const draft = ref({})
const savingEdit = ref(false)
const firstInputRef = ref(null)

/* ---------- DnD state ---------- */
const draggingIndex = ref(null)

/* ---------- Fetch & helpers ---------- */
const fetchSlides = async () => {
  loading.value = true
  errorMsg.value = ''
  const { data, error } = await supabase
    .from('slideshow')
    .select('id,file_title,order_index,duration_sec,starts_at,ends_at,is_published,created_at')
    .order('order_index', { ascending: true, nullsFirst: true })
    .order('created_at', { ascending: true })

  if (error) {
    errorMsg.value = error.message
    rows.value = []
  } else {
    rows.value = data || []
    // normalize order if all (or some) are 0/null/duplicates
    await maybeNormalizeOrder(rows.value)
  }

  loading.value = false
}

onMounted(fetchSlides)

const fmtDate = (iso) => {
  if (!iso) return 'N/A'
  const d = new Date(iso)
  return d.toLocaleString()
}

/* ---------- Normalize order (one-time fixer) ---------- */
async function maybeNormalizeOrder(list) {
  if (!list || list.length === 0) return

  // detect if there are duplicates, nulls, or all zeros
  const idxs = list.map(r => (r.order_index ?? 0))
  const hasNull = list.some(r => r.order_index == null)
  const unique = new Set(idxs)
  const allZero = idxs.every(v => v === 0) && list.length > 1
  const hasDupes = unique.size !== idxs.length

  if (!hasNull && !allZero && !hasDupes) return

  // Recompute by created_at ascending: 0..n-1
  const sorted = [...list].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  const updates = sorted.map((r, i) => ({ id: r.id, order_index: i }))

  try {
    saving.value = true
    await Promise.all(
      updates.map(u =>
        supabase.from('slideshow').update({ order_index: u.order_index }).eq('id', u.id)
      )
    )
    infoMsg.value = 'Order normalised.'
    // refetch to reflect new order
    const { data, error } = await supabase
      .from('slideshow')
      .select('id,file_title,order_index,duration_sec,starts_at,ends_at,is_published,created_at')
      .order('order_index', { ascending: true, nullsFirst: true })
      .order('created_at', { ascending: true })
    if (!error) rows.value = data || rows.value
  } catch (e) {
    errorMsg.value = e.message || String(e)
  } finally {
    saving.value = false
  }
}

/* ---------- Modal: open/close/save ---------- */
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

/* ---------- Publish / Delete ---------- */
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

/* ---------- Drag & Drop reorder ---------- */
const onDragStart = (idx) => (draggingIndex.value = idx)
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
    errorMsg.value = e.message || String(e)
  } finally {
    saving.value = false
  }
}

const sortedRows = computed(() => rows.value) // Already sorted by query; DnD maintains it
</script>

<template>
  <section class="panel">
    <h2>Slides</h2>

    <!-- <p v-if="loading">Loading…</p>
    <p v-if="errorMsg" class="err">❌ {{ errorMsg }}</p>
    <p v-if="infoMsg" class="ok">✅ {{ infoMsg }}</p> -->

    <div v-if="!loading" class="table">
      <div class="thead">
        <div class="col-title">
          Title <span class="tip-bubble tip-title">?</span>
        </div>
        <div class="col-title col-order">
          Order <span class="tip-bubble tip-order">?</span>
        </div>
        <div class="col-title col-dur">
          Duration <span class="tip-bubble tip-duration">?</span>
        </div>
        <div class="col-title col-date">
          Date added / Starts <span class="tip-bubble tip-date-added">?</span>
        </div>
        <div class="col-title col-date">
          Date to be removed <span class="tip-bubble tip-date-to-be-removed">?</span>
        </div>
        <div class="col-title col-pub">
          Published <span class="tip-bubble tip-published">?</span>
        </div>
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
        <div class="col-text">{{ r.file_title }}</div>
        <div class="col-text col-order">{{ r.order_index ?? 0 }}</div>
        <div class="col-text col-dur">{{ r.duration_sec }}s</div>
        <div class="col-text col-date">{{ fmtDate(r.starts_at) }}</div>
        <div class="col-text col-date">{{ fmtDate(r.ends_at) }}</div>
        <div class="col-text col-pub">
          <span :class="r.is_published ? 'pill yes' : 'pill no'">
            {{ r.is_published ? 'Yes' : 'No' }}
          </span>
        </div>
        <div class="col-actions">
          <button class="btn sm" @click="openEdit(r)">Edit</button>
          <button class="btn sm" @click="togglePublish(r)">{{ r.is_published ? 'Unpublish' : 'Publish' }}</button>
          <button class="btn sm danger" @click="delRow(r)">Delete</button>
          <span class="drag-hint" title="Drag row to reorder">⋮⋮</span>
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
          <input
            ref="firstInputRef"
            v-model="draft.file_title"
            @keydown.enter.prevent="saveEditModal"
          />
        </label>

        <label>Order
          <input
            type="number"
            v-model.number="draft.order_index"
            @keydown.enter.prevent="saveEditModal"
          />
        </label>

        <label>Duration (sec)
          <input
            type="number"
            v-model.number="draft.duration_sec"
            @keydown.enter.prevent="saveEditModal"
          />
        </label>

        <label>Starts at
          <input
            type="datetime-local"
            v-model="draft.starts_at"
            @keydown.enter.prevent="saveEditModal"
          />
        </label>

        <label>Date to be removed
          <input
            type="datetime-local"
            v-model="draft.ends_at"
            @keydown.enter.prevent="saveEditModal"
          />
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
.panel { background:#fff; padding:18px; border-radius:16px; }
h2 { margin:0 0 12px 0; color:#000; font-family:"Outfit", sans-serif; }
.table { width:100%; }
.thead, .row {
  display:grid;
  grid-template-columns: 1fr 100px 120px 220px 220px 110px 220px;
  gap:12px; align-items:center; margin-bottom:24px;
}
.thead {
  padding:10px 10px; font-weight:700; color:#0b0b0b;
  border-bottom:1px solid #1f2937;
}
.row {
  padding:10px; border:1px solid #000; background:#efefef;
  border-radius:12px; color:#000; margin:5px 0;
}
.row:nth-child(odd){ background:#c7c7c7; color:#000; }
.row[draggable="true"]{ cursor:grab; }
.row:active{ cursor:grabbing; }
.col-text { font-family:"Outfit", sans-serif; }
.col-title { font-family:"Outfit", sans-serif; color:#000; }
.col-actions { display:flex; gap:8px; align-items:center; }
input {
  width:auto; padding:8px 10px; border-radius:10px;
  border:1px solid #000; background:#efefef; color:#000 !important;
}
.pill{ padding:4px 8px; border-radius:999px; font-size:12px; }
.pill.yes{ background:#064e3b; color:#bbf7d0; }
.pill.no{ background:#7f1d1d; color:#fecaca; }

.btn{ padding:8px 10px; border-radius:10px; border:1px solid #334155;
  background:#0b1222; color:#e5edff; cursor:pointer; font-family:"Outfit", sans-serif; }
.btn:hover{ border-color:#475569; }
.btn.sm{ padding:6px 8px; font-size:12px; }
.btn.primary{ background:#efcc23; color:#111; border-color:#efcc23; font-weight:700; }
.btn.danger{ border-color:#7f1d1d; color:#fecaca; }
.drag-hint{ opacity:.5; padding:0 6px; user-select:none; color:#000; font-size:25px; }

/* Modal */
.modal-overlay{
  position:fixed; inset:0; background:rgba(0,0,0,.45);
  display:grid; place-items:center; z-index:50;
}
.modal{
  width:min(720px, 92vw); background:#fff; border-radius:12px;
  padding:24px; box-shadow:0 25px 70px rgba(0,0,0,.45);
  color:#000; font-family:'Outfit', sans-serif;
}
.modal h3{ margin:0 0 12px 0; }
.form{ display:flex; flex-direction:column; gap:10px; }
.modal-actions{ display:flex; gap:10px; margin-top:20px; }

/* Tooltips (hard-coded text) */
.tip-bubble{
  display:inline-grid; place-items:center; width:18px; height:18px;
  border-radius:50%; font-size:12px; margin-left:6px;
  border:1px solid #00000066; background:#0b1222; color:#e5edff; cursor:help;
  position:relative;
}
.tip-bubble::after{
  position:absolute; left:0; top:100%; margin-top:8px;
  background:#0b1222; color:#e5edff; border:1px solid #1f2937;
  padding:8px 10px; border-radius:10px; font-size:12px; white-space:nowrap;
  opacity:0; transform:translateY(6px); pointer-events:none;
  transition:opacity .15s ease, transform .15s ease; z-index:10;
}
.tip-bubble:hover::after,
.tip-bubble:focus::after{ opacity:1; transform:translateY(0); }

.tip-title::after{ content:"Give the slide a short, clear name used in admin lists."; }
.tip-order::after{ content:"Order in the slideshow. Drag rows to reorder."; }
.tip-duration::after{ content:"Time each slide remains on screen."; }
.tip-date-added::after{ content:"When the slide becomes active. Blank = now."; }
.tip-date-to-be-removed::after{ content:"When the slide should stop showing. Blank = never delete."; }
.tip-published::after{ content:"Auto-true unless Starts at is in the future."; }

@media (max-width:1200px){
  .thead, .row { grid-template-columns: 1fr 70px 90px 180px 180px 90px 200px; }
}
@media (max-width:900px){
  .thead, .row { grid-template-columns: 1fr 60px 80px 160px 160px 80px 1fr; }
}
</style>
