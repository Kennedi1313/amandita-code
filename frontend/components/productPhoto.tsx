import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { FiShoppingBag } from "react-icons/fi";

export function PhotoPlaceholder({
  name,
  className = "h-full w-full",
  showLabel = false,
}: {
  name: string;
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label={`Foto indisponível para ${name}`}
      className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-stone-50 to-stone-200 text-stone-600 ${className}`}
    >
      <FiShoppingBag
        aria-hidden="true"
        strokeWidth={1.3}
        className="h-auto w-1/3 max-w-12"
      />
      {showLabel && <span className="text-xs">Foto indisponível</span>}
    </span>
  );
}

type ProductPhotoProps = Omit<ImageProps, "src" | "onError"> & {
  src: string | null;
  showLabel?: boolean;
};

export default function ProductPhoto({
  src,
  alt,
  showLabel,
  ...props
}: ProductPhotoProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || failedSrc === src) {
    return (
      <PhotoPlaceholder
        name={alt}
        showLabel={showLabel}
        className={props.fill ? undefined : props.className}
      />
    );
  }

  return (
    <Image {...props} src={src} alt={alt} onError={() => setFailedSrc(src)} />
  );
}
