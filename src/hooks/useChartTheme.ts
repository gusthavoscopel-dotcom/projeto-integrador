import { usePreferences } from '@/contexts/PreferencesContext';

/**
 * Cores dos gráficos (Recharts precisa de valores concretos, não variáveis CSS).
 * Paleta categórica validada para daltonismo: azul (1) e laranja (2), nesta ordem.
 */
export function useChartTheme() {
  const { isDark } = usePreferences();
  return isDark
    ? {
        series: ['#338ced', '#e76624', '#00a888', '#d28e05'],
        categorical: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
        ordinal: ['#9dc8f7', '#519ced', '#2370cd', '#1757ac'],
        grid: '#1E2C46',
        axis: '#2E3E5C',
        text: '#93A0B8',
        surface: '#0E182A',
      }
    : {
        series: ['#257de0', '#f47230', '#00b894', '#f2a600'],
        categorical: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
        ordinal: ['#84b9f3', '#338ced', '#1b64be', '#0e3d7e'],
        grid: '#E8ECF2',
        axis: '#CBD3DF',
        text: '#5D6880',
        surface: '#FFFFFF',
      };
}
