import { SkeletonCard } from '@/components/ui/display';

/** Route loading: the keep's portcullis rises while the page arrives. */
export default function Loading() {
  return (
    <div className="container stack stack-lg route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="keep-loader" aria-hidden="true">
        <svg viewBox="0 0 160 132" width="168" height="138">
          <defs>
            <clipPath id="keep-arch"><path d="M58 128V86Q58 64 80 62Q102 64 102 86V128Z" /></clipPath>
          </defs>
          {/* towers and curtain wall */}
          <path className="keep-stone" d="M14 128V40h8v-8h6v8h6v-8h6v8h8v88Z" />
          <path className="keep-stone" d="M112 128V40h8v-8h6v8h6v-8h6v8h8v88Z" />
          <path className="keep-stone keep-stone-2" d="M44 128V58h6v-7h7v7h7v-7h7v7h7v-7h7v7h7v-7h7v7h6v70Z" />
          <path className="keep-seam" d="M14 62h34M112 62h34M14 88h34M112 88h34M44 78h72M44 104h14M102 104h14" />
          {/* banners */}
          <path className="keep-pole" d="M31 32V12M129 32V12" />
          <path className="keep-banner keep-banner-l" d="M31 13h16l-4 6 4 6H31Z" />
          <path className="keep-banner keep-banner-r" d="M129 13h16l-4 6 4 6h-16Z" />
          {/* gate: glow behind, portcullis rising */}
          <path className="keep-glow" d="M58 128V86Q58 64 80 62Q102 64 102 86V128Z" />
          <g clipPath="url(#keep-arch)">
            <g className="keep-portcullis">
              <path d="M62 60v70M70 60v70M78 60v70M86 60v70M94 60v70M58 74h44M58 90h44M58 106h44M58 122h44" />
            </g>
          </g>
          <path className="keep-arch" d="M58 128V86Q58 64 80 62Q102 64 102 86V128" />
          <path className="keep-ground" d="M2 129h156" />
        </svg>
        <span className="keep-loader-text">Loading page…</span>
        <span className="keep-loader-bar" />
      </div>
      <div className="grid grid-3" aria-hidden="true">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
