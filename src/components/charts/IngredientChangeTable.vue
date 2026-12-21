<!-- 버전별 재료 배합 변화표. 대시보드에 있던 것을 노트 상세로 옮김 (OVENOTE-169)
     최근 limit개 버전 열만 보여 주고, 괄호 안은 바로 앞 버전 대비 변화 -->
<script setup>
import { computed } from 'vue'

import { ingredientTable } from '@/utils/dashboard'

const props = defineProps({
  changes: { type: Object, default: null },
  limit: { type: Number, default: 4 },
})

const table = computed(() => ingredientTable(props.changes, props.limit))
</script>

<template>
  <div class="mix">
    <p v-if="!table.rows.length" class="caption">버전에 재료를 적으면 버전마다 어떻게 바뀌었는지 보여 드려요.</p>
    <template v-else>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">재료</th>
              <th v-for="no in table.columns" :key="no" scope="col">ver.{{ no }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in table.rows" :key="row.name">
              <th scope="row">{{ row.name }}</th>
              <td v-for="(cell, i) in row.cells" :key="i" :class="{ 'is-changed': cell.changed }">
                {{ cell.text }}<span v-if="cell.change" class="change"> {{ cell.change }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="caption">
        괄호 안은 바로 앞 버전과 비교한 변화예요.<template v-if="table.hidden">
          최근 {{ table.columns.length }}개 버전만 보여 줘요.</template
        >
      </p>
    </template>
  </div>
</template>

<style scoped>
.mix {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  min-width: 0;
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-body);
  line-height: 23px;
}

.table th,
.table td {
  padding: 12px;
  border-bottom: 1px solid var(--color-line);
  text-align: left;
  vertical-align: middle;
}

.table tbody tr:last-child > * {
  border-bottom: 0;
}

.table thead th {
  background: var(--color-peach);
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 22px;
}

.table tbody th {
  font-weight: 700;
  word-break: keep-all;
}

/* 양은 줄바꿈 없이, 열이 많으면 표 안에서 가로로 넘긴다 */
.table td {
  white-space: nowrap;
}

.change {
  white-space: nowrap;
}

.is-changed {
  font-weight: 700;
  color: var(--color-primary);
}

.caption {
  margin: 0;
  font-size: var(--text-small);
  line-height: 1.5;
  color: var(--color-muted);
  word-break: keep-all;
}

@media (max-width: 767px) {
  .change {
    display: block;
  }
}
</style>
