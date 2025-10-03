// src/stores/auth.js
import { defineStore } from 'pinia'
import { supabase } from '@/lib/supabase.js'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    isAdmin: false,
    loading: true,
    error: null,
  }),

  actions: {
    async init() {
      // get current session/user
      const { data } = await supabase.auth.getUser()
      this.user = data.user ?? null
      if (this.user) await this.refreshAdminFlag()

      // watch for changes
      supabase.auth.onAuthStateChange(async (_event, session) => {
        this.user = session?.user ?? null
        if (this.user) await this.refreshAdminFlag()
        else this.isAdmin = false
      })

      this.loading = false
    },

    async refreshAdminFlag() {
      this.isAdmin = false
      if (!this.user) return
      const { data, error } = await supabase
        .from('admins')
        .select('id')
        .eq('id', this.user.id)
        .maybeSingle()

      if (error) {
        console.error(error)
        this.error = error.message
      }
      this.isAdmin = !!data
    },

    async signInWithPassword(email, password) {
      this.error = null
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        this.error = error.message
        throw error
      }
      this.user = data.user
      await this.refreshAdminFlag()
    },

    async signOut() {
      await supabase.auth.signOut()
      this.user = null
      this.isAdmin = false
    },
  },
})
