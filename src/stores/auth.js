import { defineStore } from 'pinia'
import { supabase } from '@/lib/supabase.js'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    isAdmin: false,
    loading: true,
    error: null,
    _initPromise: null,
  }),

  actions: {
    async init() {
      if (this._initPromise) return this._initPromise
      this._initPromise = (async () => {
        try {
          // 1) get current user
          const { data } = await supabase.auth.getUser()
          this.user = data.user ?? null
          // 2) admin flag
          if (this.user) await this.refreshAdminFlag()

          // 3) subscribe to future changes
          supabase.auth.onAuthStateChange(async (_event, session) => {
            this.user = session?.user ?? null
            if (this.user) await this.refreshAdminFlag()
            else this.isAdmin = false
          })
        } finally {
          this.loading = false
        }
      })()
      return this._initPromise
    },

    async refreshAdminFlag() {
      this.isAdmin = false
      this.error = null
      if (!this.user) return
      const { data, error } = await supabase
        .from('admins')
        .select('id')
        .eq('id', this.user.id)
        .maybeSingle()
      if (error) this.error = error.message
      this.isAdmin = !!data
    },

    async signInWithPassword(email, password) {
      this.error = null
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) { this.error = error.message; throw error }
      this.user = data.user
      await this.refreshAdminFlag()
      return this.user
    },

    async signOut() {
      await supabase.auth.signOut()
      this.user = null
      this.isAdmin = false
    },
  },
})
