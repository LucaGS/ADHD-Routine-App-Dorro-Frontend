import React, { createContext, useState, useContext, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import { DarkTheme as NavDarkTheme, DefaultTheme as NavLightTheme } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ThemeContext = createContext();

// Ein ruhiges Teal als einzige Akzentfarbe: Es steht in der ganzen App für
// "das, was du jetzt tun kannst" (Starten, Speichern, Weiter).
// Kontrastwerte (WCAG) stehen jeweils dahinter.
const lightColors = {
    primary: '#0F766E',            // auf Hintergrund 5.1:1, Weiß darauf 5.5:1
    onPrimary: '#FFFFFF',
    primaryContainer: '#CCFBF1',
    onPrimaryContainer: '#134E4A', // 8.4:1
    secondaryContainer: '#E3EFEC',
    onSecondaryContainer: '#1F3B37',
    tertiary: '#B45309',           // "Zeit ist um", 5.0:1 auf Weiß
    background: '#F7F6F2',
    surface: '#FFFFFF',
    surfaceVariant: '#EFEDE8',
    onSurface: '#1C1B1A',          // 15.9:1
    onSurfaceVariant: '#5F5B55',   // 6.2:1
    outline: '#8A857D',
    outlineVariant: '#DAD6CF',
    error: '#B3261E',              // 6.5:1 auf Weiß
};

const darkColors = {
    primary: '#5EEAD4',            // 11.3:1 auf Fläche
    onPrimary: '#042F2E',          // 9.8:1
    primaryContainer: '#134E4A',
    onPrimaryContainer: '#CCFBF1',
    secondaryContainer: '#24332F',
    onSecondaryContainer: '#D3E8E3',
    tertiary: '#FBBF24',
    background: '#121212',
    surface: '#1E1E1E',
    surfaceVariant: '#2A2927',
    onSurface: '#ECEAE6',          // 15.6:1
    onSurfaceVariant: '#B4AFA8',   // 7.7:1
    outline: '#8F8A83',
    outlineVariant: '#3A3835',
    error: '#F2B8B5',              // 9.8:1
};

// 'system' | 'light' | 'dark'
export const ThemeProvider = ({ children }) => {
    const systemScheme = useColorScheme();
    const [preference, setPreferenceState] = useState('system');

    useEffect(() => {
        AsyncStorage.getItem('theme')
            .then((saved) => {
                if (saved === 'light' || saved === 'dark' || saved === 'system') {
                    setPreferenceState(saved);
                }
            })
            .catch((error) => console.error('Error loading theme preference:', error));
    }, []);

    const setPreference = async (value) => {
        setPreferenceState(value);
        try {
            await AsyncStorage.setItem('theme', value);
        } catch (error) {
            console.error('Error saving theme preference:', error);
        }
    };

    const isDarkMode = preference === 'system' ? systemScheme === 'dark' : preference === 'dark';

    const theme = useMemo(() => {
        const base = isDarkMode ? MD3DarkTheme : MD3LightTheme;
        return {
            ...base,
            roundness: 3,
            colors: {
                ...base.colors,
                ...(isDarkMode ? darkColors : lightColors),
                elevation: {
                    ...base.colors.elevation,
                    level1: isDarkMode ? '#232322' : '#FFFFFF',
                    level2: isDarkMode ? '#272726' : '#FBFAF8',
                    level3: isDarkMode ? '#2B2B29' : '#F4F2EE',
                },
            },
        };
    }, [isDarkMode]);

    const navigationTheme = useMemo(() => {
        const base = isDarkMode ? NavDarkTheme : NavLightTheme;
        return {
            ...base,
            colors: {
                ...base.colors,
                primary: theme.colors.primary,
                background: theme.colors.background,
                card: theme.colors.background,
                text: theme.colors.onSurface,
                border: theme.colors.outlineVariant,
            },
        };
    }, [isDarkMode, theme]);

    return (
        <ThemeContext.Provider value={{ isDarkMode, preference, setPreference, theme, navigationTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
