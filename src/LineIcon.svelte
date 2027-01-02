<script lang="ts">
  let {
    size = 20,
    class: className = '',
    'aria-hidden': ariaHidden = true,
  }: {
    size?: number;
    class?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
  } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  class={className}
  aria-hidden={ariaHidden}
>
  <path
    d="M12 2.5C6.201 2.5 1.5 6.322 1.5 11.035c0 4.222 3.726 7.758 8.76 8.427.34.073.804.225.922.517.105.265.069.68.034.948 0 0-.123.738-.15.896-.045.265-.21 1.037.909.566 1.118-.472 6.034-3.553 8.234-6.085C21.74 14.622 22.5 12.927 22.5 11.035 22.5 6.322 17.799 2.5 12 2.5Z"
    fill="currentColor"
  />
  <text
    x="12"
    y="12.6"
    text-anchor="middle"
    font-family="Arial, Helvetica, sans-serif"
    font-size="5.6"
    font-weight="900"
    letter-spacing="-0.15"
    fill="#087c3d"
  >LINE</text>
</svg>
