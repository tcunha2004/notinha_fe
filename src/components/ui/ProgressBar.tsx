import { cn } from '../../lib/cn';

const tones = {
  /** Ink, for the green "Lendo" screen. */
  tinta:
    'bg-tinta/15 [&::-moz-progress-bar]:bg-tinta [&::-webkit-progress-bar]:bg-tinta/15 [&::-webkit-progress-value]:bg-tinta',
  /** Green, for the page background (ink would vanish in the dark theme). */
  marca:
    'bg-superficie [&::-moz-progress-bar]:bg-marca [&::-webkit-progress-bar]:bg-superficie [&::-webkit-progress-value]:bg-marca',
};

/** Native `<progress>` as a 6px capsule. */
export function ProgressBar({
  value,
  max,
  label,
  tone = 'tinta',
}: {
  value: number;
  max: number;
  label: string;
  tone?: keyof typeof tones;
}) {
  return (
    <progress
      value={value}
      max={max}
      aria-label={label}
      className={cn(
        'block h-1.5 w-full appearance-none overflow-hidden rounded-full [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-[width]',
        tones[tone],
      )}
    />
  );
}
