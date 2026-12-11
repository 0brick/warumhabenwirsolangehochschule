<script setup lang="ts">
import type { ShareRow } from '../data/plans'

defineProps<{
  title: string
  items: ShareRow[]
}>()
</script>

<template>
  <section class="share">
    <h3 class="share-title">{{ title }}</h3>
    <ul class="share-list">
      <li v-for="item in items" :key="item.label" class="share-item">
        <div class="share-head">
          <span class="share-label" :title="item.label">{{ item.label }}</span>
          <span class="share-value">{{ item.percent }}&nbsp;%</span>
        </div>
        <div class="share-track" aria-hidden="true">
          <div class="share-bar" :style="{ width: `${item.percent}%` }" />
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.share {
  display: grid;
  /* Without the cap, a long room or lecturer label (nowrap for the ellipsis)
     widens the column and the drawer gets a sideways scroll on phones. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cui-space-3);
}

.share-title {
  margin: 0;
  font-size: var(--cui-fz-base);
  font-weight: 600;
}

.share-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cui-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.share-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cui-space-1);
}

.share-head {
  display: flex;
  justify-content: space-between;
  gap: var(--cui-space-3);
  font-size: var(--cui-fz-sm);
}

.share-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share-value {
  flex: none;
  font-variant-numeric: tabular-nums;
  color: var(--cui-text-muted);
}

.share-track {
  height: 0.8rem;
  overflow: hidden;
  background: var(--cui-bg-muted);
  border-radius: var(--cui-radius-pill);
}

.share-bar {
  height: 100%;
  background: var(--cui-color-grey-500);
  border-radius: inherit;
}
</style>
