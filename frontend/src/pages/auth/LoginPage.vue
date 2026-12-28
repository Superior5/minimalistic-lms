<script setup lang="ts">
import { computed, onUnmounted, ref, useId } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronDown, Moon, Sun } from 'lucide-vue-next'
import { LoginForm, useAuth } from '@/modules/auth'
import { useSettings } from '@/modules/settings'
import LoginIllustration from './LoginIllustration.vue'
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'
import { HkIconButton } from '@/shared/ui/icon-button'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSwitch } from '@/shared/ui/switch'

const { state, retry, logout } = useAuth()
const settings = useSettings()
const motionEnabled = computed({
  get: () => settings.state.motion,
  set: (value: boolean) => settings.setMotion(value),
})
const theme = computed({
  get: () => settings.state.theme,
  set: (value: 'paper' | 'night') => settings.setTheme(value),
})
const formFocused = ref(false)
const signedIn = ref(false)
const hintId = useId()
const showHint = ref(false)
const compact = window.matchMedia?.('(max-width: 53rem)')
const narrow = ref(compact?.matches)
function updateWidth(event: MediaQueryListEvent) {
  narrow.value = event.matches
}
compact?.addEventListener('change', updateWidth)
onUnmounted(() => compact?.removeEventListener('change', updateWidth))

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  const host = event.currentTarget as HTMLElement
  if (!(next instanceof Node) || !host.contains(next)) formFocused.value = false
}
</script>

<template>
  <div :data-login-exit="signedIn && motionEnabled ? '' : undefined">
    <div class="spread">
      <header>
        <RouterLink
          to="/"
          :data-theme="narrow ? undefined : 'paper'"
          class="signature hk-trigger rounded-control"
          aria-label="Хикма — на главную"
        >
          <HikmaLogo horizontal label="" class="hk-hover" />
        </RouterLink>
        <div class="tools">
          <HkSwitch v-model="motionEnabled" label="Движение" />
          <HkIconButton
            :label="theme === 'night' ? 'Светлая тема' : 'Тёмная тема'"
            @click="theme = theme === 'night' ? 'paper' : 'night'"
          >
            <Sun v-if="theme === 'night'" /><Moon v-else />
          </HkIconButton>
        </div>
      </header>
      <LoginIllustration :animated="motionEnabled" :quiet="formFocused" />
      <div class="binding" aria-hidden="true"></div>
      <main>
        <div class="entry" @focusin="formFocused = true" @focusout="onFocusOut">
          <h1 class="hk-display text-heading">Вход в Хикму</h1>
          <HkNote
            v-if="state.notice === 'password-changed'"
            tone="success"
            role="status"
            class="mb-5"
          >
            Пароль изменён. Войдите с новым паролем.
          </HkNote>
          <HkNote
            v-else-if="state.notice === 'session-expired'"
            tone="info"
            role="status"
            class="mb-5"
          >
            Сессия истекла. Войдите снова.
          </HkNote>

          <HkLoadingRegion :pending="state.status === 'checking'">
            <template #loading><HikmaLoader label="Проверяем сессию…" /></template>
            <div v-if="state.status === 'unconfigured'" role="status" class="space-y-3">
              <h2 class="hk-section text-heading">API не настроен</h2>
              <p class="hk-body text-muted-ink">
                Приложение запущено без адреса API. Обратитесь к администратору или укажите
                <code class="hk-code rounded-control px-1">VITE_API_BASE_URL</code> перед сборкой.
              </p>
            </div>
            <div v-else-if="state.status === 'offline'" role="alert" class="space-y-4">
              <h2 class="hk-section text-heading">Нет связи с сервером</h2>
              <p class="hk-body text-muted-ink">
                Не удалось проверить сохранённую сессию. Проверьте подключение и повторите попытку.
              </p>
              <div class="flex flex-wrap gap-3">
                <HkButton type="button" @click="retry">Повторить</HkButton>
                <HkButton type="button" variant="secondary" @click="logout()">Выйти</HkButton>
              </div>
            </div>

            <template v-else>
              <LoginForm @success="signedIn = true" />
              <div class="help">
                <button
                  type="button"
                  class="rounded-control"
                  :aria-expanded="showHint"
                  :aria-controls="hintId"
                  @click="showHint = !showHint"
                >
                  У меня временный пароль <ChevronDown :size="17" aria-hidden="true" />
                </button>
                <p v-show="showHint" :id="hintId" class="hk-ui text-muted-ink">
                  Введите его в поле «Пароль». После входа Хикма предложит задать новый пароль.
                </p>
              </div>
            </template>
          </HkLoadingRegion>
        </div>
      </main>
    </div>
    <div v-if="signedIn && motionEnabled" class="login-cover" aria-hidden="true">
      <svg class="rim" width="100%" height="100%" fill="none" focusable="false">
        <circle cx="50%" cy="50%" stroke="var(--hk-brand-leaf)" stroke-width="18" />
        <circle cx="50%" cy="50%" stroke="var(--hk-bg-page)" stroke-width="15" />
        <circle cx="50%" cy="50%" stroke="var(--hk-brand-ink)" stroke-width="5" />
      </svg>
      <HikmaLogo class="mark" label="" />
    </div>
  </div>
</template>

<style scoped>
.login-cover {
  display: none;
}
@media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
  .login-leaving {
    --wipe-duration: calc(5 * var(--hk-time-panel));
    position: fixed;
    inset: 0;
    z-index: var(--hk-z-transition);
    overflow: hidden;
    pointer-events: none;
    background: var(--hk-bg-page);
    animation: reveal var(--wipe-duration) var(--hk-ease-in-out) both;
  }
  .login-leaving .login-cover {
    display: grid;
    place-items: center;
    position: fixed;
    inset: 0;
    z-index: 2;
    background: var(--hk-bg-page);
    animation: cover var(--wipe-duration) var(--hk-ease-in-out) both;
  }
  .rim {
    position: absolute;
    inset: 0;
  }
  /* SVG r and circle() percentages use the same normalized viewport diagonal.
     The clip shows the inner half of each stroke at a constant width. */
  .rim circle {
    animation: rim var(--wipe-duration) var(--hk-ease-in-out) both;
  }
  .login-cover .mark {
    width: clamp(4rem, 8vw, 6rem);
    height: auto;
    animation: mark var(--wipe-duration) var(--hk-ease-in-out) both;
  }
}
@keyframes cover {
  from {
    clip-path: circle(0% at center);
  }
  40%,
  to {
    clip-path: circle(72% at center);
  }
}
@keyframes reveal {
  from,
  60% {
    clip-path: circle(72% at center);
  }
  to {
    clip-path: circle(0% at center);
  }
}
@keyframes rim {
  from,
  to {
    r: 0%;
  }
  40%,
  60% {
    r: 72%;
  }
}
@keyframes mark {
  from,
  5%,
  to {
    opacity: 0;
    transform: scale(0.94);
  }
  25%,
  70% {
    opacity: 1;
    transform: scale(1);
  }
  86% {
    opacity: 0;
    transform: scale(0.98);
  }
}

.spread {
  --pad: clamp(2rem, 4vw, 5rem);
  --border-width: 36px;
  display: grid;
  grid-template-columns: calc(55% - var(--border-width)) var(--border-width) 45%;
  grid-template-rows: 6rem 1fr;
  min-height: 100svh;
}
.binding {
  grid-area: 1/2/3/3;
  background: var(--hk-bg-subtle);
  box-shadow:
    inset 1px 0 var(--hk-border-subtle),
    inset -1px 0 var(--hk-border-subtle);
}
.binding::before,
.binding::after {
  content: '';
  display: block;
  background: var(--hk-text-secondary);
  opacity: 0.67;
  mask: url('./binding.svg') top / 100% 128px no-repeat;
}
/* Fit whole sprigs, then repeat just the opening star as the bottom cap. */
.binding::before {
  height: calc(100% - 24px);
  mask-repeat: no-repeat round;
}
.binding::after {
  height: 24px;
}
header {
  grid-area: 1/1/2/-1;
  justify-content: space-between;
  padding-inline: var(--pad);
  z-index: 1;
}
.signature {
  background: transparent;
}
.signature :deep(svg) {
  width: 9rem;
  height: auto;
}
header,
.tools,
.help button {
  display: flex;
  align-items: center;
}
.tools {
  gap: 1.5rem;
}
main {
  grid-area: 2/3;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  place-items: center;
  padding: 2rem var(--pad) 8rem;
  overflow-wrap: anywhere;
}
.entry {
  width: min(100%, 25rem);
}
h1 {
  margin-bottom: 2.25rem;
}
.help {
  margin-top: 1.25rem;
  position: relative;
}
.help button {
  cursor: pointer;
  min-height: var(--hk-hit-target);
  gap: 0.5rem;
  color: var(--hk-text-link);
}
.help button:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.help button svg {
  transition: transform var(--hk-time-base) var(--hk-ease-out);
}
.help button[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
@media (min-width: 53.001rem) {
  .help p {
    position: absolute;
    inset: 100% 0 auto;
  }
}
@media (max-width: 64rem) {
  .spread {
    --pad: 1.5rem;
    grid-template-columns: calc(52% - var(--border-width)) var(--border-width) 48%;
  }
}
@media (max-width: 53rem) {
  .spread {
    display: flex;
    flex-direction: column;
    --pad: var(--hk-gutter);
  }
  .binding {
    display: none;
  }
  header {
    min-height: 4.5rem;
    flex-wrap: wrap;
  }
  .signature :deep(svg) {
    width: 7.25rem;
  }
  .tools {
    gap: 0.5rem;
  }
  .tools :deep(.hk-choice) {
    gap: 0.5rem;
    font-size: 0.875rem;
  }
  main {
    padding: clamp(1.5rem, 4.2vh, 3rem) var(--pad) 2rem;
  }
  h1 {
    font-size: 2rem;
    margin-bottom: 1.5rem;
  }
  .help {
    margin-top: 0.75rem;
  }
}
</style>
