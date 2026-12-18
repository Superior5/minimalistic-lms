import type { Preview } from '@storybook/vue3-vite'
import '../stories/catalog.css'

document.documentElement.lang = 'ru'

export default {
  parameters: { layout: 'fullscreen', backgrounds: { disable: true } },
  globalTypes: {
    theme: {
      description: 'Тема Хикмы',
      toolbar: {
        icon: 'paintbrush',
        dynamicTitle: true,
        items: [
          { value: 'paper', title: 'Бумага' },
          { value: 'night', title: 'Ночь' },
        ],
      },
    },
  },
  initialGlobals: { theme: 'paper' },
  decorators: [
    (story, context) => {
      document.documentElement.dataset.theme = context.globals.theme === 'night' ? 'night' : 'paper'
      return {
        components: { story },
        template: context.parameters.screen
          ? '<div class="min-h-screen bg-page text-ink font-sans"><story /></div>'
          : '<main class="catalog min-h-screen bg-page text-ink font-sans"><story /></main>',
      }
    },
  ],
} satisfies Preview
