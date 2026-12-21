<!-- 메뉴 고르기 토글 목록 (OVENOTE-173). 기록하기 → 새 베이킹 페이지에서 드롭다운 대신 쓴다.
     분류표 순서로 대분류(제과·제빵·기타) › 중분류 › 메뉴를 접었다 펼치며 고른다. 대분류에 중분류가 하나뿐이고
     이름이 같으면(기타 › 기타) 한 단계를 건너뛴다. 메뉴가 골라져 있으면 그 자리의 토글을 열어 둔다. -->
<script setup>
import { computed, ref, watch } from 'vue'

import LineIcon from '@/components/common/LineIcon.vue'
import { buildTaxonomy, categoryKey, groupKey, menuPath, openKeysFor } from '@/utils/menuTaxonomy'

const props = defineProps({
  modelValue: { type: String, default: '' },
  menus: { type: Array, default: () => [] },
  label: { type: String, default: '메뉴' },
  required: { type: Boolean, default: false },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  name: { type: String, default: 'menuId' },
})
const emit = defineEmits(['update:modelValue', 'change'])

const taxonomy = computed(() => buildTaxonomy(props.menus))
const selected = computed(() => props.menus.find((m) => String(m.menuId) === props.modelValue))
const message = computed(() => props.error || props.hint)
const messageId = `${props.name}-picker-msg`

const open = ref(new Set())
const isOpen = (key) => open.value.has(key)

function onToggle(key, event) {
  const next = new Set(open.value)
  if (event.target.open) next.add(key)
  else next.delete(key)
  open.value = next
}

// 밖에서 메뉴가 정해지면(레시피 상세의 '이 레시피로 시작') 그 자리를 펼친다
watch(
  selected,
  (menu) => {
    if (!menu) return
    open.value = new Set([...open.value, ...openKeysFor(menu)])
  },
  { immediate: true },
)

const flat = (category) => category.groups.length === 1 && category.groups[0].name === category.name

function choose(menu) {
  emit('update:modelValue', String(menu.menuId))
  emit('change', menu)
}
</script>

<template>
  <fieldset
    class="picker"
    :class="{ 'picker--error': error }"
    :aria-describedby="message ? messageId : undefined"
    :aria-invalid="Boolean(error)"
  >
    <legend class="picker__legend">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </legend>

    <p class="picker__selected" aria-live="polite">
      <template v-if="selected">
        <LineIcon name="check-circle" :size="18" />
        <span>{{ menuPath(selected) }}</span>
      </template>
      <template v-else>분류를 펼쳐 메뉴를 골라 주세요.</template>
    </p>

    <div class="picker__list">
      <details
        v-for="category in taxonomy"
        :key="category.name"
        class="toggle toggle--category"
        :open="isOpen(categoryKey(category.name))"
        @toggle="onToggle(categoryKey(category.name), $event)"
      >
        <summary class="toggle__summary">
          <LineIcon class="toggle__chevron" name="chevron-down" :size="18" />
          <span class="toggle__name">{{ category.name }}</span>
          <span class="toggle__count">{{ category.count }}개</span>
          <span v-if="selected && selected.category === category.name" class="toggle__picked">{{ selected.name }}</span>
        </summary>

        <div v-if="flat(category)" class="options">
          <label
            v-for="menu in category.groups[0].menus"
            :key="menu.menuId"
            class="option"
            :class="{ 'option--on': modelValue === String(menu.menuId) }"
          >
            <input
              type="radio"
              class="visually-hidden"
              :name="name"
              :value="String(menu.menuId)"
              :checked="modelValue === String(menu.menuId)"
              @change="choose(menu)"
            />
            {{ menu.name }}
          </label>
        </div>

        <div v-else class="picker__groups">
          <details
            v-for="group in category.groups"
            :key="group.name"
            class="toggle toggle--group"
            :open="isOpen(groupKey(category.name, group.name))"
            @toggle="onToggle(groupKey(category.name, group.name), $event)"
          >
            <summary class="toggle__summary">
              <LineIcon class="toggle__chevron" name="chevron-down" :size="16" />
              <span class="toggle__name">{{ group.name }}</span>
              <span class="toggle__count">{{ group.menus.length }}</span>
            </summary>
            <div class="options">
              <label
                v-for="menu in group.menus"
                :key="menu.menuId"
                class="option"
                :class="{ 'option--on': modelValue === String(menu.menuId) }"
              >
                <input
                  type="radio"
                  class="visually-hidden"
                  :name="name"
                  :value="String(menu.menuId)"
                  :checked="modelValue === String(menu.menuId)"
                  @change="choose(menu)"
                />
                {{ menu.name }}
              </label>
            </div>
          </details>
        </div>
      </details>
    </div>

    <p v-if="error" :id="messageId" class="picker__message picker__message--error" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="messageId" class="picker__message">{{ hint }}</p>
  </fieldset>
</template>

<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.picker__legend {
  margin-bottom: 8px;
  padding: 0;
  font-size: var(--text-label);
  font-weight: 700;
  line-height: 1.45;
}

.picker__selected {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-small);
  line-height: var(--leading-body);
}

.picker__selected span {
  color: var(--color-ink);
  font-weight: 700;
}

.picker__list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-cream);
  overflow: hidden;
}

.picker--error .picker__list {
  border-color: var(--color-red);
}

.toggle--category + .toggle--category {
  border-top: 1px solid var(--color-line);
}

.toggle__summary {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 0 16px;
  list-style: none;
  cursor: pointer;
}

.toggle__summary::-webkit-details-marker {
  display: none;
}

.toggle__summary:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.toggle__chevron {
  flex: none;
  transform: rotate(-90deg);
  transition: transform 0.15s;
}

.toggle[open] > .toggle__summary .toggle__chevron {
  transform: none;
}

.toggle--category > .toggle__summary .toggle__name {
  font-size: var(--text-body);
  font-weight: 700;
}

.toggle__count {
  color: var(--color-muted);
  font-size: var(--text-small);
}

.toggle__picked {
  margin-left: auto;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--color-butter);
  font-size: var(--text-small);
  font-weight: 700;
}

.picker__groups {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 12px 12px 28px;
}

.toggle--group {
  border: 1px solid var(--color-line);
  border-radius: var(--radius-12);
  background: var(--color-surface);
}

.toggle--group > .toggle__summary {
  min-height: 44px;
  padding: 0 14px;
}

.toggle--group > .toggle__summary .toggle__name {
  font-weight: 700;
}

.options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 4px 14px 14px;
}

.toggle--category > .options {
  padding: 0 16px 16px 44px;
}

.option {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-surface);
  font-size: var(--text-small);
  cursor: pointer;
}

.option:hover {
  border-color: var(--color-primary);
}

.option--on {
  border-color: var(--color-primary);
  background: var(--color-butter);
  font-weight: 700;
}

.option:has(input:focus-visible) {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.picker__message {
  margin: 0;
  font-size: var(--text-small);
  line-height: var(--leading-body);
  color: var(--color-muted);
}

.picker__message--error {
  color: var(--color-red);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 767px) {
  .picker__groups {
    padding-left: 12px;
  }

  .toggle--category > .options {
    padding-left: 16px;
  }
}
</style>
