<script setup>
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ref, onUnmounted } from 'vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const links = [
  { to: { name: 'admin-upload' },   label: 'Upload Image' },
  { to: { name: 'admin-slides' },   label: 'Edit Slides' },
  { to: { name: 'admin-settings' }, label: 'Settings' },
]

const go = (to) => router.push(to)
const isActive = (to, exact=false) =>
  exact ? route.path === to : route.path.startsWith(to)

  const confirming = ref(false)
let revertTimer = null

function askToConfirm() {
  // if already confirming, treat this click as the confirmation
  if (confirming.value) return doSignOut()
    confirming.value = true
}

async function doSignOut() {
  clearTimeout(revertTimer)
  confirming.value = false
  try {
    await auth.signOut()
  } finally {
    router.replace({ name: 'login' }) // or { path: '/login' }
  }
}

function cancelConfirm() {
  clearTimeout(revertTimer)
  confirming.value = false
}

onUnmounted(() => clearTimeout(revertTimer))
</script>

<template>
  <div class="admin-sidebar">
        <img class="brand-logo" src="@/assets/logo.png" alt="Leigh Rugby Logo" />
        <div class="brand">Leigh RUFC Admin</div>

        <nav class="nav">
            <RouterLink
                v-for="l in links"
                :key="l.label"
                :to="l.to"
                class="nav-item"
                active-class="active"         
                exact-active-class="active"    
            >
                {{ l.label }}
            </RouterLink>
        </nav>

        <div class="spacer" />
        <div class="signout-wrap">
        <button
        v-if="!confirming"
        class="btn signout"
        @click="askToConfirm"
        >
        Sign out
        </button>

        <div v-else class="confirm-row">
            <button
                class="btn confirm"
                @click="askToConfirm"
                @mouseenter="clearTimeout(revertTimer)"
                @mouseleave="revertTimer = setTimeout(() => (confirming.value = false), 12000)"
            >
                Confirm you want to Sign out
            </button>
            <button class="btn cancel" @click="cancelConfirm">×</button>
        </div>

    </div>
        <div class="club-lines">
            <div class="line line-one"></div>
            <div class="line line-two"></div>
        </div>
    </div>
</template>

<style scoped>
.admin-sidebar {
  display:flex; flex-direction:column;
  width: 240px; 
  background: #191919; color:#d7dde8; 
  position: sticky; top:0;
  padding: 50px 16px;
  overflow: hidden;
  margin: 24px;
  border-radius: 12px;
  box-shadow: rgba(0, 0, 0, 0.35) 0px 5px 15px;
}

.line {
    position: absolute;
    width: 450px;
    height: 20px;
    background: #efcc23;
}

.line-one {
    bottom: 90px;
    left: -30px;
    transform: rotate(-21deg);
}

.line-two {
    bottom: 150px;
    left: -30px;
    transform: rotate(-21deg);
}

.brand { 
    font-weight: 800; 
    line-height:1.1; 
    font-size: 20px; 
    color:#e6edf7; 
    margin: 24px 0; 
    text-align: center;
    font-family: "Outfit", sans-serif;
}
.nav { display:flex; flex-direction:column; gap:8px; }
.nav-item {
  text-align:left; padding:10px 12px; border-radius:12px; background:transparent; color:#c8cfda;
  border:1px solid transparent; cursor:pointer;
  text-decoration: none;
  font-family: "Outfit", sans-serif;
}
.nav-item:hover {color:#fff; }
.nav-item.active { 
    background: #efcc23;
    color: #000000;
}
.spacer { flex:1; }
.me { display:flex; flex-direction:column; gap:8px; }
.me-email { font-size:12px; color:#94a3b8; }
.signout { 
    padding: 8px 10px;
    border-radius: 10px;
    background: #000000;
    color: #e2e8f0;
    border: 1px solid #ffffff;
    cursor: pointer;
    position: relative;
    z-index: 2;
    width: 100%;
}
.signout:hover { 
    background: #1a1a1a;
}

.confirm-row {
    display: flex;
    flex-direction: row;
    gap: 8px;
    align-items: center;
    justify-content: center;
    width: 100%;
}

.confirm { 
    padding: 8px 10px;
    border-radius: 10px;
    background: #b50000;
    color: #e2e8f0;
    border: 1px solid #ffffff;
    cursor: pointer;
    position: relative;
    z-index: 2;
    width: 100%;
    transition: background 0.3s ease;
}
.confirm:hover { 
    background: #7b0000;
}

.cancel { 
    padding: 2px;
    border-radius: 12px;
    background: #ffffff;
    color: #000000;
    border: 1px solid #000000;
    cursor: pointer;
    position: relative;
    z-index: 2;
    width: 40px;
    height: 33px;
    font-size: 20px;
}



.brand-logo {
    width: 60px;
    margin: 0 auto;
}
</style>
