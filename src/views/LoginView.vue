<script setup>
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const auth = useAuthStore()

const submit = async () => {
  loading.value = true
  try {
    await auth.signInWithPassword(email.value.trim(), password.value)
    const params = new URLSearchParams(location.hash.split('?')[1] || '')
    const r = params.get('r') || '#/admin'
    location.hash = r.startsWith('#') ? r : `#${r}`
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">
    <img class="brand" src="@/assets/logo.png" alt="Leigh Rugby Logo" />

    <div class="card">
      <h1>Admin Login</h1>

      <form class="form" @submit.prevent="submit">
        <label for="email">Email</label>
        <input
          id="email"
          v-model="email"
          type="email"
          required
          autocomplete="email"
          placeholder="you@example.com"
        />

        <label for="password">Password</label>
        <div class="password-field">
            <input
                id="password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                autocomplete="current-password"
                placeholder="Your password"
            />
            <button
                class="toggle-inside"
                type="button"
                @click="showPassword = !showPassword"
                :aria-pressed="showPassword"
            >
                {{ showPassword ? 'Hide' : 'Show' }}
            </button>
        </div>


        <button class="submit" :disabled="loading">
          <span v-if="loading" class="spinner" aria-hidden="true"></span>
          {{ loading ? 'Signing in' : 'Sign in' }}
        </button>

        <p class="grey-small">Looking for the slideshow? <a href="https://leighrufc.co.uk/slideshow" target="_blank">Click here</a></p>

        <p v-if="auth.error" class="error">Error: {{ auth.error }}</p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login-wrap {
  min-height: auto;
  display: grid;
  place-items: start center;
  background: var(--bg);
  padding: 48px 16px;
  gap: 60px;
}

.brand {
  width: 108px;
  height: auto;
  user-select: none;
}

.grey-small {
  font-size: 12px;
  color: #666;
  font-family: "Outfit", sans-serif;
}

.grey-small a {
  color: #666;
  font-family: "Outfit", sans-serif;
  text-decoration: underline;
}

.card {
  width: min(560px, 92vw);
  background: #FFF;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 8px 28px rgba(0,0,0,.08);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.card h1 {
  margin: 0 0 16px 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  font-family: "Outfit", sans-serif;
}

.form {
    width: 100%;
    max-width: 560px;   /* pick a width you like (420–560) */
    display: grid;
    margin: 0 auto; 
    gap: 10px;
}

label {
  font-size: 14px;
  color: var(--muted);
  font-family: "Outfit", sans-serif;
}

input {
  appearance: none;
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid black;
  background: transparent;
  color: var(--text);
  outline: none;
  font-family: "Outfit", sans-serif;
}
input:focus {
  border-color: var(--focus);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--focus) 30%, transparent);
}

/* wrap positions the toggle over the input */
.password-field {
  position: relative;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
}

/* give room so text doesn't sit under the toggle */
.password-field input {
  width: 100%;
  padding-right: 92px; /* space for the toggle button */
  box-sizing: border-box;
}

/* the toggle lives inside the input, right-aligned */
.toggle-inside {
  position: absolute;
  top: 50%;
  right: 10px;
  transform: translateY(-50%);
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: #fff0;           /* transparent, matches your theme */
  color: var(--text);
  cursor: pointer;
  line-height: 1;
  white-space: nowrap;
}

/* hover/focus styles */
.toggle-inside:hover { border-color: var(--focus); }
.toggle-inside:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.toggle {
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}
.toggle:hover { border-color: var(--focus); color: var(--text); }

.submit {
  margin-top: 8px;
  padding: 10px 14px;
  width: 100%;
  border: none;
  border-radius: 12px;
  background: #efcc23;
  color: #1c1917;
  font-weight: 700;
  font-family: "Outfit", sans-serif;
  cursor: pointer;
  transition: background 0.3s ease;
}

.submit:hover {
  background: #d4b41f;
}

.submit:disabled {
  opacity: .7;
  cursor: not-allowed;
}

.error {
  margin-top: 10px;
  color: #e5484d;
  font-size: 14px;
  font-family: "Outfit", sans-serif;
}

/* tiny spinner */
.spinner {
  display: inline-block;
  width: 18px;
  height: 18px;
  margin-right: 6px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin .8s linear infinite;
  vertical-align: -3px;
}

input { 
  width: 100%;
  box-sizing: border-box;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>
