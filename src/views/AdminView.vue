<script setup>
</script>

<template>
  <div class="admin-shell">
    <AdminSidebar />
    <main class="admin-main">
      <section class="admin-content">
        <RouterView />
      </section>
    </main>
  </div>
</template>

<style scoped>
.admin-shell { display:flex; height: 100vh; background:#e0e0e0; color:#e6edf7; }
.admin-main { 
    flex: 1;
    display: flex;
    flex-direction: column;
    margin: 24px 24px 24px 0;
    width: 100%;
    background: #ffffff;
    border-radius: 12px;
    overflow: scroll;
    box-shadow: rgba(0, 0, 0, 0.35) 0px 5px 15px;
    padding: 34px;


}
.admin-header {
  position:sticky; top:0; z-index:10;
  backdrop-filter:saturate(120%) blur(6px);
  background:rgba(11,13,18,.6); border-bottom:1px solid #151a24;
  padding:16px 20px;
}
.admin-header h1 { font-size:20px; font-weight:700; margin:0; }
.admin-content { padding:20px; position: relative; }
</style>

<!-- Register child component locally -->
<script>
import AdminSidebar from '@/components/AdminSidebar.vue'
export default { components: { AdminSidebar } }
</script>
