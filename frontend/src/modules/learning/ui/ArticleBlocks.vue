<script setup lang="ts">
import { HkCheckbox } from '@/shared/ui/checkbox'
import { inject, defineAsyncComponent } from 'vue'
import { context, names, roles, safeUrl, type Block } from '../model/document'
import { embedUrl } from '../model/media'
import Runs from './TextRuns.vue'
import MediaItem from './MediaItem.vue'
const MathText = defineAsyncComponent(() => import('./MathText.vue'))
const Listing = defineAsyncComponent(() => import('./CodeListing.vue'))
defineProps<{ blocks: Block[] }>()
const lesson = inject(context)!
const file = (id: string) => lesson.files.find((f) => f.id === id)
</script>
<template>
  <div class="lesson-article hk-reading">
    <div
      v-for="b in blocks"
      :id="'el-' + b.id"
      :key="b.id"
      :style="{ textAlign: 'align' in b ? b.align : undefined }"
    >
      <component
        :is="'h' + b.level"
        v-if="b.type === 'heading'"
        :class="b.level < 3 ? 'hk-title' : 'hk-section'"
        ><Runs :content="b.content"
      /></component>
      <blockquote v-else-if="b.type === 'quote'">
        <Runs :content="b.content" />
        <footer>
          {{ b.author }}
          <a v-if="b.sourceUrl && safeUrl(b.sourceUrl)" :href="b.sourceUrl">{{
            b.source || b.sourceUrl
          }}</a
          ><span v-else>{{ b.source }}</span>
        </footer>
      </blockquote>
      <p v-else-if="'content' in b" :class="{ 'hk-caption': b.type === 'footnote' }">
        <sup v-if="b.type === 'footnote'">⁎ </sup><Runs :content="b.content" />
      </p>
      <aside v-else-if="b.type === 'callout'" class="lesson-callout" :data-kind="b.kind">
        <strong>{{ b.title || roles[b.kind] }}</strong
        ><ArticleBlocks :blocks="b.blocks" />
      </aside>
      <details v-else-if="b.type === 'details'" :open="b.expanded">
        <summary>{{ b.title }}</summary>
        <ArticleBlocks :blocks="b.blocks" />
      </details>
      <component
        :is="b.type === 'list' && b.style === 'ordered' ? 'ol' : 'ul'"
        v-else-if="'items' in b"
        :class="{ checks: b.type === 'checklist' }"
        ><li v-for="item in b.items" :id="'el-' + item.id" :key="item.id">
          <HkCheckbox
            label=""
            v-if="'checked' in item"
            disabled
            :model-value="item.checked"
            aria-label="Отмечено автором"
          />
          <Runs :content="item.content" /><ArticleBlocks
            v-if="item.blocks"
            :blocks="item.blocks"
          /></li
      ></component>
      <div v-else-if="b.type === 'columns'" class="lesson-columns">
        <ArticleBlocks v-for="c in b.columns" :id="'el-' + c.id" :key="c.id" :blocks="c.blocks" />
      </div>
      <div
        v-else-if="b.type === 'table'"
        class="overflow-auto"
        tabindex="0"
        role="region"
        aria-label="Таблица"
      >
        <table>
          <caption>
            {{
              b.caption
            }}
          </caption>
          <tbody>
            <tr v-for="(r, i) in b.rows" :key="i">
              <component
                :is="(!i && b.headerRow) || (!j && b.headerColumn) ? 'th' : 'td'"
                v-for="(c, j) in r"
                :id="'el-' + c.id"
                :key="c.id"
                :style="{ textAlign: c.align }"
                ><Runs :content="c.content"
              /></component>
            </tr>
          </tbody>
        </table>
      </div>
      <hr v-else-if="b.type === 'divider'" />
      <MathText v-else-if="b.type === 'formula'" display :latex="b.latex" />
      <template v-else-if="b.type === 'code'"
        ><strong>{{ b.title }}</strong
        ><Listing :files="b.files"
      /></template>
      <template v-else-if="b.type === 'diff' || b.type === 'terminal' || b.type === 'output'">
        <a v-if="b.exampleId" :href="'#el-' + b.exampleId">К примеру</a>
        <Listing
          v-if="b.type === 'diff'"
          :files="[
            {
              id: 'diff-' + b.id,
              text: b.lines.map((l) => l.text).join('\n'),
              lineNumbers: b.lineNumbers,
              language: b.language,
              fileName: b.fileName || names.diff,
            },
          ]"
          :diff="b.lines"
        />
        <Listing
          v-else
          :files="[
            {
              id: 'run-' + b.id,
              text: b.text,
              fileName: names[b.type],
              language: b.type === 'terminal' ? b.language : undefined,
            },
          ]"
        />
      </template>
      <figure v-else-if="b.type === 'gallery'">
        <ArticleBlocks class="lesson-gallery" :blocks="b.images" />
        <figcaption>{{ b.caption }}</figcaption>
      </figure>
      <figure
        v-else-if="'fileVersionId' in b || b.type === 'embed'"
        :style="{
          maxWidth:
            b.type === 'video' && b.height
              ? Math.min(b.width ?? Infinity, (b.height * 16) / 9) + 'px'
              : 'width' in b && b.width
                ? b.width + 'px'
                : undefined,
          marginInlineStart:
            'align' in b && (b.align === 'right' || b.align === 'center') ? 'auto' : undefined,
          marginInlineEnd: 'align' in b && b.align === 'center' ? 'auto' : undefined,
        }"
      >
        <template v-if="b.type === 'embed'">
          <iframe
            v-if="embedUrl(b.url)"
            :src="embedUrl(b.url)"
            :title="b.caption || 'Видео'"
            class="w-full aspect-video"
            :height="b.height"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerpolicy="no-referrer"
            allowfullscreen
          />
          <a v-if="safeUrl(b.url)" :href="b.url" rel="noopener noreferrer" target="_blank"
            >Открыть видео</a
          >
        </template>
        <MediaItem
          v-else-if="file(b.fileVersionId)"
          :file="file(b.fileVersionId)!"
          :read="lesson.read"
          :kind="b.type"
          :height="'height' in b ? b.height : undefined"
          :alt="b.type === 'image' ? b.alt : undefined"
        />
        <span v-else>Файл недоступен</span>
        <figcaption>{{ b.caption }}</figcaption>
      </figure>
      <p v-else>Этот блок пока не поддерживается.</p>
    </div>
  </div>
</template>
