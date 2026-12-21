import { Monitor, Moon, Sun } from 'lucide-react'
import type { Theme } from '../theme'
import { Button } from './ui/button'

const options: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System theme', icon: Monitor },
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
]

export function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (theme: Theme) => void }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would restyle a plain button row
    <div role="group" aria-label="Theme" className="flex gap-1">
      {options.map(({ value, label, icon: Icon }) => (
        <Button
          key={value}
          type="button"
          variant={theme === value ? 'default' : 'ghost'}
          size="icon-sm"
          aria-label={label}
          aria-pressed={theme === value}
          title={label}
          onClick={() => onChange(value)}
        >
          <Icon />
        </Button>
      ))}
    </div>
  )
}
