import { useTheme } from '../../contexts/ThemeContext'
import type { Theme } from '../../contexts/ThemeContext'

const themeOptions: { value: Theme; label: string; icon: string }[] = [
  { value: 'light', label: '라이트', icon: '☀️' },
  { value: 'dark', label: '다크', icon: '🌙' },
]

export function ThemeSelector() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="flex flex-col gap-4 p-4 bg-card border border-border rounded-lg">
      <div>
        <h3 className="text-sm font-medium text-foreground mb-3">테마 모드</h3>
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">
            {themeOptions.find((t) => t.value === 'light')?.icon}
          </span>
          <button
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
              theme === 'dark' ? 'bg-primary' : 'bg-muted'
            }`}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                theme === 'dark' ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
          <span className="text-muted-foreground">
            {themeOptions.find((t) => t.value === 'dark')?.icon}
          </span>
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          {themeOptions.find((t) => t.value === theme)?.label} 모드
        </div>
      </div>
    </div>
  )
}
