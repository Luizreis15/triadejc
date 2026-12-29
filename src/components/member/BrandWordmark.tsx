import { cn } from "@/lib/utils";

/** Assinatura da Jornada: "Jornada de" em versalete dourado, "Transformação Interior" em itálico. */
export function BrandWordmark({
  className,
  emClassName,
  smallClassName,
}: {
  className?: string;
  emClassName?: string;
  smallClassName?: string;
}) {
  return (
    <span className={cn("al-wordmark inline-block leading-[1.05]", className)}>
      <small className={smallClassName}>Jornada de</small>
      <em className={emClassName}>Transformação Interior</em>
    </span>
  );
}
