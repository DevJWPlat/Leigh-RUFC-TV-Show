<script setup>
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'

const email = ref('')
const password = ref('')
const loading = ref(false)
const auth = useAuthStore()

const submit = async () => {
  loading.value = true
  try {
    await auth.signInWithPassword(email.value, password.value)
    // go to admin area or home after login
    window.location.hash = '#/admin'
  } catch (e) {
    // error is also in auth.error
    console.error(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
    <section style="max-width:420px;margin:48px auto;padding:16px;">
        <h1>Admin Login</h1>
        <form @submit.prevent="submit">
            <label>Email</label>
            <input v-model="email" type="email" required style="display:block;width:100%;padding:8px;margin-bottom:12px;" />
            <label>Password</label>
            <input v-model="password" type="password" required style="display:block;width:100%;padding:8px;margin-bottom:12px;" />
            <button :disabled="loading" style="padding:8px 12px;">
                {{ loading ? 'Signing in…' : 'Sign in' }}
            </button>
            <p v-if="auth.error" style="color:#f55;margin-top:12px;">{{ auth.error }}</p>
        </form>
    </section>
</template>
