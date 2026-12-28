<script setup lang="ts">
import type { SpaceSection } from '@/modules/space'

defineProps<{
  name: SpaceSection['id'] | 'overview' | 'settings'
  motion: boolean
}>()
</script>

<template>
  <svg
    class="space-icon"
    :class="{ animated: motion }"
    :data-icon="name"
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <g v-if="name === 'overview'" class="move rosette">
      <path
        v-for="turn in [0, 90, 180, 270]"
        :key="turn"
        :transform="`rotate(${turn} 12 12)`"
        d="M10.3 10.3C5.7 10.6 3.2 8.5 3.2 3.2C8.5 3.2 10.6 5.7 10.3 10.3Z"
        :class="{ accent: turn === 90 }"
        :fill="turn === 90 ? 'currentColor' : 'none'"
      />
    </g>

    <g v-else-if="name === 'academic'">
      <path
        d="M6 4.5H18Q21 4.5 21 7.5V16C21 19.4 19.4 21 16 21H6Q3 21 3 18V7.5Q3 4.5 6 4.5ZM3 9H21M7.5 2.5V6.5M16.5 2.5V6.5"
      />
      <path d="M7.5 13h.1m4.4 0h.1m4.4 0h.1M7.5 17h.1m4.4 0h.1m4.4 0h.1" stroke-width="2.1" />
      <rect
        class="move date accent"
        x="10"
        y="11"
        width="4"
        height="4"
        rx="1.2"
        stroke="none"
        fill="currentColor"
      />
    </g>

    <g v-else-if="name === 'students'" class="move cap">
      <path d="M1.8 9 12 4.5 22.2 9 12 13.5ZM5.5 11V16.5Q12 21.8 18.5 16.5V11" />
      <g class="move tassel accent">
        <path d="M21.5 9.5V16" />
        <path
          d="M21.5 15Q19.7 16.8 20 20L23 19.5Q23.2 16.5 21.5 15Z"
          fill="currentColor"
          stroke="none"
        />
      </g>
    </g>

    <g v-else-if="name === 'groups'">
      <g class="move left">
        <circle cx="5.1" cy="8" r="2.25" />
        <path d="M1.6 16.5Q1.8 12.7 5.8 12.7" />
      </g>
      <g class="move right">
        <circle cx="18.9" cy="8" r="2.25" />
        <path d="M22.4 16.5Q22.2 12.7 18.2 12.7" />
      </g>
      <g class="move leader">
        <circle class="accent" cx="12" cy="10.5" r="3" />
        <path d="M5.8 20.5C6.5 14.2 17.5 14.2 18.2 20.5" />
      </g>
    </g>

    <g v-else-if="name === 'memberships'">
      <path d="M13.5 3H7Q4 3 4 6V18Q4 21 7 21H15Q18 21 18 18V16M7.5 7.5H11M7.5 11H9" />
      <path class="ink accent" d="M7.5 16.2 10 18.2 14.5 14" pathLength="1" />
      <g class="move quill accent">
        <path
          d="M10.5 14.5C10.7 9 15.4 4.8 21.5 3C21.2 5.8 20.2 8.3 18.5 10L16 10.6 16.7 12Q14.3 14.2 10.5 14.5Z"
          fill="currentColor"
          stroke-width="1.2"
        />
        <path d="M7.5 16.2 12 13" />
      </g>
    </g>

    <g v-else-if="name === 'teachers'">
      <path d="M3 4H21V16H3ZM1.8 16H22.2M12 16V21M7 21H17" />
      <path d="M6.5 12 10 8.5 13 11.5" />
      <path class="ink accent" d="M13 11.5 17.5 7" pathLength="1" />
      <path class="move chalk accent" d="m13 11.5 2.1 2.1" stroke-width="2.3" />
    </g>

    <g v-else-if="name === 'subjects'">
      <path
        d="M4 5.5C6.8 5.5 9 6 12 8C15 6 17.2 5.5 20 5.5V18.5C17.2 18.5 15 19 12 21C9 19 6.8 18.5 4 18.5Z"
      />
      <path d="M12 8V21" />
      <path class="ink accent" d="M7 11H9.5M7 15H9.5" pathLength="1" />
      <g class="move mark accent">
        <circle cx="16" cy="12" r="2" fill="currentColor" stroke="none" />
        <path d="M16 14V17" />
      </g>
    </g>

    <g v-else-if="name === 'courses'">
      <path d="M12 9V21Q8.5 18.3 2 19V6Q8 5.6 12 9Q16 5.6 22 6V19Q15.5 18.3 12 21Z" />
      <path class="move page" d="M12 9Q14 5 19 3V15.5Q15 16 12 20Z" fill="var(--hk-bg-page)" />
      <path
        class="move ribbon accent"
        d="M5 6.4V15L7 13.4 9 15V7.5Z"
        stroke="none"
        fill="currentColor"
      />
    </g>

    <g v-else-if="name === 'settings'">
      <path d="M2.5 7H21.5M2.5 17H21.5" />
      <g fill="currentColor" stroke-width="1.2">
        <path class="move upper accent" d="M4.6 7Q8 0 11.4 7Q8 14 4.6 7Z" />
        <path class="move lower" d="M12.6 17Q16 10 19.4 17Q16 24 12.6 17Z" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.space-icon {
  --engaged: 0;
  pointer-events: none;
  overflow: visible;
}
.is-current .accent,
:focus-visible > .space-icon .accent {
  color: var(--hk-text-editorial);
}
@media (hover: hover) {
  :hover > .space-icon .accent {
    color: var(--hk-text-editorial);
  }
}
@media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
  .animated .accent {
    transition: color var(--hk-time-fast) var(--hk-ease-out);
  }
  .animated .move {
    transition:
      transform var(--hk-time-panel) var(--hk-ease-in-out),
      color var(--hk-time-fast) var(--hk-ease-out);
  }
  .animated .ink {
    transition:
      stroke-dashoffset var(--hk-time-panel) var(--hk-ease-in-out),
      color var(--hk-time-fast) var(--hk-ease-out);
  }
  :focus-visible > .animated {
    --engaged: 1;
  }
  @media (hover: hover) {
    :hover > .animated {
      --engaged: 1;
    }
  }
}
.rosette {
  transform-origin: 12px 12px;
  transform: rotate(calc(45deg * var(--engaged))) scale(calc(1 - 0.13 * var(--engaged)));
}
.date {
  transform: translate(calc(4.5px * var(--engaged)), calc(4px * var(--engaged)));
}
.cap {
  transform: translateY(calc(-2px * var(--engaged)));
}
.tassel {
  transform-origin: 21.5px 9.5px;
  transform: rotate(calc(-16deg * var(--engaged)));
}
.left {
  transform: translate(calc(1px * var(--engaged)), calc(-2px * var(--engaged)));
}
.right {
  transform: translate(calc(-1px * var(--engaged)), calc(-2px * var(--engaged)));
}
.leader {
  transform: translateY(calc(1.5px * var(--engaged)));
}
.ink {
  stroke-dasharray: 1;
  stroke-dashoffset: calc(1 - var(--engaged));
}
.quill {
  transform-origin: 7.5px 16.2px;
  transform: translate(calc(7px * var(--engaged)), calc(-2.2px * var(--engaged)))
    rotate(calc(-14deg * var(--engaged))) scale(calc(1 - 0.3 * var(--engaged)));
}
.chalk {
  transform: translate(calc(4.5px * var(--engaged)), calc(-4.5px * var(--engaged)));
}
.page {
  transform-origin: 12px 12px;
  transform: scaleX(calc(1 - 1.85 * var(--engaged)));
}
.ribbon {
  transform: translateY(calc(-3px * var(--engaged)));
}
.mark {
  transform-origin: 16px 12px;
  transform: translate(calc(1.5px * var(--engaged)), calc(-1.5px * var(--engaged)))
    rotate(calc(18deg * var(--engaged)));
}
.upper {
  transform: translateX(calc(8px * var(--engaged)));
}
.lower {
  transform: translateX(calc(-8px * var(--engaged)));
}
</style>
