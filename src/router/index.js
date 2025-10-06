// src/router/index.js
import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import LoginView from '@/views/LoginView.vue'

// Admin layout + pages
import AdminLayout from '@/views/AdminView.vue'                 // acts as layout
import UploadView from '@/views/admin/UploadView.vue'           // your upload screen
import EditSlides from '@/views/admin/SlidesView.vue'
import AdminSettings from '@/views/admin/SettingsView.vue'

import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/login', name: 'login', component: LoginView },

    {
      path: '/admin',
      component: AdminLayout,
      meta: { requiresAdmin: true },
      children: [
        { path: '', redirect: { name: 'admin-upload' } },      // default to upload
        { path: 'upload',   name: 'admin-upload',   component: UploadView },
        { path: 'slides',   name: 'admin-slides',   component: EditSlides },
        { path: 'settings', name: 'admin-settings', component: AdminSettings },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.init() // ✅ wait until user/admin computed

  if (to.meta.requiresAdmin) {
    if (!auth.user) return { name: 'login', query: { r: to.fullPath } }
    if (!auth.isAdmin) return { name: 'login', query: { r: to.fullPath } }
  }
})

export default router
