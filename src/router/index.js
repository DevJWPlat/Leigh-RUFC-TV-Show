import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import LoginView from '@/views/LoginView.vue'
// Make a placeholder admin page for now:
const AdminView = () => import('@/views/AdminView.vue')

import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHashHistory(), // hash mode for GitHub Pages
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/login', name: 'login', component: LoginView },
    { path: '/admin', name: 'admin', component: AdminView, meta: { requiresAdmin: true } },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (auth.loading) {
    // init may still be running on first navigation
    await new Promise((r) => setTimeout(r, 0))
  }
  if (to.meta.requiresAdmin && !auth.isAdmin) {
    return { name: 'login' }
  }
})

export default router
