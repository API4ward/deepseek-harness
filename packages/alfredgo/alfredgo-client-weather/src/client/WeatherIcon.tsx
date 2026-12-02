/** Decorative occupant of the weather page's sidebar entry. */
import { IconLightOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/**
 * Render the sun glyph at the size the sidebar asks for; the sidebar owns the accessible label.
 * @param props - the sidebar's icon share.
 * @returns the decorative icon.
 */
export function WeatherIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return <IconLightOutlineRegular size={size} />
}
