// Gemeinsame Maße, damit die App auf kleinen Handys, großen Handys,
// Foldables und Tablets gleich gut funktioniert.
import { useEffect, useState } from 'react';
import { Keyboard, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Breite der Inhaltsspalte auf großen Bildschirmen (Listen, Formulare).
export const CONTENT_MAX_WIDTH = 720;
// Ab dieser kürzeren Bildschirmseite gilt ein Gerät als Tablet/Foldable.
// Android 16 ignoriert dort die Hochformat-Sperre, die App läuft also auch quer.
export const LARGE_SCREEN_MIN = 600;

export const useScreenSize = () => {
    const { width, height } = useWindowDimensions();
    const shortSide = Math.min(width, height);
    return {
        width,
        height,
        isLarge: shortSide >= LARGE_SCREEN_MIN,
        isLandscape: width > height,
        // Sehr schmale Handys (z. B. 320 dp) oder große Systemschrift.
        isNarrow: width < 360,
    };
};

// Höhe der Bildschirmtastatur. Expo-Apps zeichnen auf Android randlos:
// Das Fenster schrumpft nicht mehr, wenn die Tastatur aufgeht, also muss
// das Layout selbst Platz machen. Der Wert zählt ohne Navigationsleiste.
export const useKeyboardHeight = () => {
    const [height, setHeight] = useState(0);
    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const show = Keyboard.addListener(showEvent, (e) => setHeight(e?.endCoordinates?.height || 0));
        const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
        return () => {
            show.remove();
            hide.remove();
        };
    }, []);
    return height;
};

// Maße für Dialoge: nie breiter als der Bildschirm, nie höher als der
// sichtbare Bereich (auch mit offener Tastatur), auf Tablets nicht zu breit.
const DIALOG_MAX_WIDTH = 560;
const DIALOG_GAP = 16;
const PAPER_FIRST_CHILD_MARGIN = 24;

export const useDialogFrame = () => {
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const keyboard = useKeyboardHeight();
    const side = Math.max(DIALOG_GAP, insets.left, insets.right);
    const dialogWidth = Math.min(DIALOG_MAX_WIDTH, width - 2 * side);
    // Der Dialog-Container zieht oben und unten schon die Systemleisten ab.
    const maxHeight = Math.max(
        200,
        height - insets.top - insets.bottom - keyboard - 2 * DIALOG_GAP
    );
    return {
        // Für den Dialog selbst (Paper-Surface)
        dialogStyle: {
            width: dialogWidth,
            alignSelf: 'center',
            marginHorizontal: 0,
            marginTop: DIALOG_GAP,
            // Über der Tastatur zentrieren statt dahinter verschwinden.
            marginBottom: DIALOG_GAP + keyboard,
        },
        // Für den inneren Container (erstes Kind des Dialogs): hält Titel und
        // Buttons sichtbar, der Inhalt dazwischen scrollt. Paper gibt dem
        // ersten Kind oben 24 dp Abstand, der zählt zur Höhe dazu.
        bodyStyle: { maxHeight: maxHeight - PAPER_FIRST_CHILD_MARGIN, flexShrink: 1 },
    };
};

// Abstand nach unten für Screens mit Eingabefeldern auf Android: Der Screen
// reicht bis zum unteren Rand (unter die Navigationsleiste), die Tastatur
// beginnt darüber. Damit der Inhalt scrollbar bleibt und der Knopf unter den
// Feldern erreichbar ist, muss der Container um beides schrumpfen.
// iOS nutzt weiter KeyboardAvoidingView.
export const useAndroidKeyboardPadding = () => {
    const keyboard = useKeyboardHeight();
    const insets = useSafeAreaInsets();
    if (Platform.OS !== 'android' || !keyboard) return 0;
    return keyboard + insets.bottom;
};

// Snackbars auf Tablets nicht über die ganze Breite ziehen.
export const SNACKBAR_WRAPPER = { width: '100%', maxWidth: 600, alignSelf: 'center' };
