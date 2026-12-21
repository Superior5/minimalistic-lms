<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router'
import { useAuth } from '@/modules/auth'
import HikmaBackdrop from '@/shared/brand/HikmaBackdrop.vue'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'

const router = useRouter()
const { state, logout } = useAuth()

function enter() {
  void router.push({
    name: state.status === 'password-change-required' ? 'change-password' : 'login',
  })
}

function openSpace() {
  void router.push({ name: 'space' })
}
</script>

<template>
  <div class="bg-page text-ink relative flex min-h-screen flex-col overflow-hidden">
    <HikmaBackdrop />
    <header class="border-line relative z-10 border-b">
      <div class="mx-auto flex h-16 max-w-(--hk-content-max) items-center px-(--hk-gutter)">
        <RouterLink to="/" class="hk-trigger inline-flex rounded-control py-2">
          <HikmaLogo horizontal label="" class="hk-hover h-auto w-28 sm:w-32" />
          <span class="sr-only">Хикма — на главную</span>
        </RouterLink>
      </div>
    </header>

    <main
      class="relative z-10 mx-auto grid w-full max-w-(--hk-content-max) flex-1 content-start gap-8 px-(--hk-gutter) py-8 sm:py-10 lg:grid-cols-12 lg:content-center lg:items-center lg:gap-12 lg:py-14"
    >
      <section class="flex flex-col lg:col-span-7">
        <p class="hk-label text-editorial">Хикма LMS</p>
        <h1 class="hk-display text-heading mt-3">Хикма</h1>
        <p class="hk-reading text-muted-ink mt-4 max-w-(--hk-reading-max)">
          Учебный процесс, материалы и задания в одном месте.
        </p>
        <p
          class="hk-caption text-muted-ink border-line mt-8 hidden max-w-(--hk-reading-max) border-t pt-5 lg:block"
        >
          Вход для преподавателей, студентов и администраторов. Интерфейс поддерживает светлую и
          тёмную темы.
        </p>
      </section>

      <section
        class="flex w-full max-w-[30rem] flex-col justify-self-start lg:col-span-5 lg:justify-self-end"
      >
        <div class="bg-surface border-line rounded-panel border p-5 sm:p-7 lg:p-8">
          <template v-if="state.status === 'authenticated'">
            <p class="hk-label text-editorial">Сессия</p>
            <h2 class="hk-section text-heading mt-2">
              Вы вошли как {{ state.user?.firstName }} {{ state.user?.lastName }}.
            </h2>
            <p class="hk-caption text-muted-ink mt-2">{{ state.user?.email }}</p>
            <div class="mt-6 flex flex-wrap gap-3">
              <HkButton type="button" @click="openSpace">Перейти к работе</HkButton>
              <HkButton type="button" variant="secondary" @click="logout()">Выйти</HkButton>
            </div>
          </template>
          <template v-else-if="state.status === 'password-change-required'">
            <p class="hk-label text-editorial">Сессия</p>
            <h2 class="hk-section text-heading mt-2">Требуется смена пароля</h2>
            <p class="hk-body text-muted-ink mt-2">
              Временный пароль нужно сменить, чтобы продолжить работу.
            </p>
            <div class="mt-6">
              <HkButton type="button" @click="enter">Сменить пароль</HkButton>
            </div>
          </template>
          <template v-else-if="state.status === 'offline'">
            <p class="hk-label text-editorial">Сессия</p>
            <h2 class="hk-section text-heading mt-2">Нет связи с сервером</h2>
            <HkNote tone="danger" role="alert" class="mt-4">
              <span class="hk-caption">
                Не удалось связаться с сервером. Проверьте подключение и повторите попытку.
              </span>
            </HkNote>
            <div class="mt-6">
              <HkButton type="button" @click="enter">Открыть вход</HkButton>
            </div>
          </template>
          <template v-else-if="state.status === 'checking'">
            <p role="status" class="hk-body text-muted-ink">Проверяем сессию…</p>
          </template>
          <template v-else-if="state.status === 'unconfigured'">
            <p class="hk-label text-editorial">Сервис</p>
            <h2 class="hk-section text-heading mt-2">API не настроен</h2>
            <p class="hk-body text-muted-ink mt-2">
              Приложение запущено без адреса API. Обратитесь к администратору или укажите
              <code class="hk-code rounded-control px-1">VITE_API_BASE_URL</code> перед сборкой.
            </p>
          </template>
          <template v-else>
            <p class="hk-label text-editorial">Вход</p>
            <h2 class="hk-section text-heading mt-2">Личный кабинет</h2>
            <p class="hk-body text-muted-ink mt-2">
              Войдите под своей учётной записью, чтобы продолжить работу.
            </p>
            <div class="mt-6">
              <HkButton type="button" @click="enter">Войти</HkButton>
            </div>
          </template>
        </div>
      </section>
    </main>
  </div>
</template>
