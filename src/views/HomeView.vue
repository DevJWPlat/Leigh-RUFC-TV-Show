<script setup>
import { onMounted, ref } from 'vue'
import { supabase } from '@/lib/supabase.js'

const status = ref('Checking Supabase...')
onMounted(async () => {
  try {
    const { data, error } = await supabase.from('games').select('*').limit(1)
    status.value = error ? `Error: ${error.message}` : `Supabase OK. Rows: ${data?.length ?? 0}`
  } catch (e) {
    status.value = `Init error: ${e.message || e}`
    console.error(e)
  }
})
</script>

<template>
  <section style="padding:16px">
    <h1>Leigh RUFC TV Show</h1>
  </section>
</template>
