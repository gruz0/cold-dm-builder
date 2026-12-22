// Under one of your own lines, for when it can be used
export function LineCheckbox({
  checked,
  onChange,
  label,
  name,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  // For a screen reader, when several lines have the same one. It starts with the label.
  name?: string
}) {
  return (
    <label className="text-muted-foreground flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        aria-label={name}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-primary size-4 shrink-0"
      />
      {label}
    </label>
  )
}
