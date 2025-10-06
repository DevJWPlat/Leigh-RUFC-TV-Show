<script setup>
import { ref, computed, watch } from 'vue'
import { supabase } from '@/lib/supabase.js'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const file = ref(null)
const previewUrl = ref('')
const file_title = ref('')
const file_type = ref('')        // READ-ONLY (auto)
const storage_path = ref('')     // READ-ONLY (auto)
const duration_sec = ref(10)
const order_index = ref(0)
const starts_at = ref('')        // optional; blank => now()
const ends_at = ref('')          // optional

const isPublishedAuto = computed(() => {
  if (!starts_at.value) return true
  const start = new Date(starts_at.value)
  return start <= new Date()
})

const uploading = ref(false)
const saving = ref(false)
const message = ref('')
const errorMsg = ref('')

const onFile = (e) => {
  const f = e.target.files?.[0]
  file.value = f || null
  previewUrl.value = f ? URL.createObjectURL(f) : ''
  if (f && !file_title.value) file_title.value = f.name.replace(/\.[^.]+$/, '')
  file_type.value = f?.type || ''   // auto
}

const canSave = computed(() =>
  !!file_title.value &&
  Number(duration_sec.value) > 0 &&
  (!!file.value || !!storage_path.value) // need a file or an already-uploaded path
)

function toIso(dtLocalStr) {
  if (!dtLocalStr) return null
  return new Date(dtLocalStr).toISOString()
}

function withTimeout(promise, ms = 15000, label = 'Request') {
  return Promise.race([
    promise,
    new Promise((_, r) => setTimeout(() => r(new Error(`${label} timeout`)), ms))
  ])
}

async function uploadToStorage() {
  if (!file.value) throw new Error('Choose a file')
  uploading.value = true
  try {
    const safeName = file.value.name.replace(/\s+/g, '_')
    const path = `slides/${Date.now()}_${safeName}`
    const { data, error } = await withTimeout(
      supabase.storage.from('slides').upload(path, file.value, { upsert: false }),
      15000,
      'Upload'
    )
    if (error) throw error
    storage_path.value = path
    return path
  } catch (e) {
    console.error('Upload error:', e)
    throw e
  } finally {
    uploading.value = false
  }
}

async function saveRecord() {
  if (!auth.user) { errorMsg.value = 'You must be signed in.'; return }
  if (!canSave.value) { errorMsg.value = 'Complete the required fields.'; return }

  saving.value = true
  errorMsg.value = ''
  message.value = ''

  try {
    // upload first if needed
    if (!storage_path.value && file.value) {
      await uploadToStorage() // sets storage_path.value
    }

    // derive never_delete from ends_at being blank
    const neverDeleteDerived = !ends_at.value

    const payload = {
      file_title: file_title.value,
      file_type: file_type.value || (file.value?.type ?? ''),
      storage_path: storage_path.value,
      duration_sec: Number(duration_sec.value),
      order_index: Number(order_index.value) || 0,
      starts_at: starts_at.value ? new Date(starts_at.value).toISOString() : new Date().toISOString(),
      ends_at: ends_at.value ? toIso(ends_at.value) : null,
      never_delete: neverDeleteDerived,
      is_published: isPublishedAuto.value,
      created_by: auth.user.id,
    }

    // ⬇️ no .select().single() so RLS on SELECT can’t block this call
    const { error } = await supabase.from('slideshow').insert([payload])
    if (error) throw error

    message.value = 'Slide saved.'
  } catch (e) {
    errorMsg.value = e.message || String(e)
    console.error('Save error:', e)
  } finally {
    saving.value = false
  }
}


</script>

<template>
  <div class="wrap">
    <h2>Upload Image</h2>

    <div class="grid">
      <!-- File -->
      <div class="field">
        <label>File</label>
        <input type="file" accept="image/*,video/*" @change="onFile" />
      </div>

      <div class="preview" v-if="previewUrl">
        <img v-if="file && file.type?.startsWith('image/')" :src="previewUrl" alt="" />
        <video v-else-if="file && file.type?.startsWith('video/')" :src="previewUrl" controls />
      </div>

      <!-- Title -->
      <div class="field">
        <label>Title</label>
        <input v-model="file_title" placeholder="Sponsor slide 1" />
      </div>

      <!-- Read-only file type + duration -->
      <div class="field two">
        <div>
          <label>Duration (sec)</label>
          <input v-model.number="duration_sec" type="number" min="1" />
        </div>
      </div>

      <!-- Order + read-only storage path -->
      <div class="field two">
        <div>
          <label>Order index</label>
          <input v-model.number="order_index" type="number" />
        </div>
      </div>

      <!-- Optional dates -->
      <div class="field two">
        <div>
          <label>Starts at</label>
          <input v-model="starts_at" type="datetime-local" />
        </div>
        <div>
          <label>Ends at</label>
          <input v-model="ends_at" type="datetime-local" :disabled="never_delete" />
        </div>
      </div>


      <div class="actions">
        <button class="btn primary" :disabled="saving || uploading || !canSave" @click="saveRecord">
          {{ (saving || uploading) ? 'Saving…' : 'Save slide' }}
        </button>
        <button class="btn" type="button" @click="
          file=null; previewUrl=''; file_title=''; duration_sec=10; order_index=0; starts_at=''; ends_at=''; never_delete=false; is_published=false; storage_path=''; file_type='';
        ">Reset</button>
      </div>

      <p v-if="message" class="ok">✅ {{ message }}</p>
      <p v-if="errorMsg" class="err">❌ {{ errorMsg }}</p>
    </div>
  </div>
</template>

<style scoped>
.wrap { display: grid; gap: 16px; }
.grid { display: grid; gap: 14px; max-width: 860px; }
.field { display: grid; gap: 6px; }
.field.two { grid-template-columns: 1fr; gap: 14px; }
label { font-weight: 600; }
input[type="text"], input[type="number"], input[type="datetime-local"], input:not([type]) {
  width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid #000; background: #efefef; color: #000;
}
.preview { margin-top: 6px; }
.preview img, .preview video { max-width: 380px; max-height: 220px; border-radius: 12px; border:1px solid #000; }
.row { display:flex; align-items:center; gap: 10px; }
.pill { padding: 6px 10px; background:#000; border-radius: 999px; font-size: 12px; }
.switches { display:flex; gap: 16px; align-items:center; }
.actions { display:flex; gap: 10px; margin-top: 4px; }
.btn { padding: 10px 14px; border-radius: 10px; border: 1px solid #e5e7eb; background:#fff; cursor:pointer; }
.btn.primary { background:#efcc23; border-color:#000; font-weight:700; color:#000; font-family: "Outfit", sans-serif; transition: all 0.3s ease; }
.btn.primary:hover { background: #d6b11c; }
.ok { color:#0f766e; }
.err { color:#e11d48; }
@media (max-width: 680px) {
  .field.two { grid-template-columns: 1fr; }
}

h2, label, input, p {
  color: #000;
  font-family: "Outfit", sans-serif;
}

input {
}

small {
  color: #2b2b2b;
  font-family: "Outfit", sans-serif;
}
</style>

