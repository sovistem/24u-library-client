import { mount } from '@vue/test-utils';
import Tooltip from 'primevue/tooltip';
import { describe, expect, it } from 'vitest';

import RatingInput from '@/components/RatingInput.vue';
import { i18n } from '@/i18n/app.i18n';

function mountRating(modelValue: number | null, disabled = false) {
  const wrapper = mount(RatingInput, {
    props: {
      modelValue,
      disabled,
      'onUpdate:modelValue': (value: number | null) => wrapper.setProps({ modelValue: value }),
    },
    attrs: { id: 'rating', 'aria-label': 'Hodnocení' },
    global: { plugins: [i18n], directives: { tooltip: Tooltip } },
  });

  return wrapper;
}

// jsdom has no layout, so give every star a 40px box starting at x = 0.
function clickStar(wrapper: ReturnType<typeof mountRating>, star: number, half: 'left' | 'right') {
  const element = wrapper.findAll('.star')[star - 1]!.element;
  element.getBoundingClientRect = () => ({ left: 0, width: 40 }) as DOMRect;
  element.dispatchEvent(
    new MouseEvent('click', { clientX: half === 'left' ? 10 : 30, bubbles: true }),
  );
}

const value = (wrapper: ReturnType<typeof mountRating>) => wrapper.props('modelValue');

describe('RatingInput', () => {
  it('exposes one labelled slider with the current value', () => {
    const slider = mountRating(3.5).get('[role="slider"]');
    expect(slider.attributes()).toMatchObject({
      id: 'rating',
      'aria-label': 'Hodnocení',
      'aria-valuenow': '3.5',
      'aria-valuemax': '5',
      'aria-valuetext': '3,5 z 5',
    });
  });

  it('sets half and whole stars by the clicked half', () => {
    const wrapper = mountRating(null);
    clickStar(wrapper, 3, 'left');
    clickStar(wrapper, 5, 'right');
    clickStar(wrapper, 1, 'left');
    expect(wrapper.emitted('update:modelValue')).toEqual([[2.5], [5], [0.5]]);
  });

  it('steps by half a star from the keyboard and clears below the minimum', async () => {
    const wrapper = mountRating(null);
    const slider = wrapper.get('[role="slider"]');
    await slider.trigger('keydown', { key: 'ArrowRight' });
    expect(value(wrapper)).toBe(0.5);
    await slider.trigger('keydown', { key: 'End' });
    await slider.trigger('keydown', { key: 'ArrowUp' });
    expect(value(wrapper)).toBe(5);
    await slider.trigger('keydown', { key: 'Home' });
    await slider.trigger('keydown', { key: 'ArrowLeft' });
    expect(value(wrapper)).toBeNull();
    await slider.trigger('keydown', { key: 'End' });
    await slider.trigger('keydown', { key: 'Delete' });
    expect(value(wrapper)).toBeNull();
  });

  it('clears through the button and ignores input when disabled', async () => {
    const wrapper = mountRating(4);
    await wrapper.get('button.clear').trigger('click');
    expect(value(wrapper)).toBeNull();
    expect(wrapper.find('button.clear').exists()).toBe(false);

    const disabled = mountRating(2, true);
    await disabled.get('[role="slider"]').trigger('keydown', { key: 'ArrowRight' });
    clickStar(disabled, 5, 'right');
    expect(value(disabled)).toBe(2);
    expect(disabled.get('[role="slider"]').attributes('tabindex')).toBe('-1');
  });

  it('shows half, full and empty stars for 2.5', () => {
    const stars = mountRating(2.5).findAll('.star svg');
    const filled = stars.map((star) =>
      star.find('path').attributes('fill') === 'currentColor'
        ? 'full'
        : star.findAll('path').length === 2
          ? 'half'
          : 'empty',
    );
    expect(filled).toEqual(['full', 'full', 'half', 'empty', 'empty']);
  });
});
