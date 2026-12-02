// Mock expo-sqlite
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(() => Promise.resolve({
    execAsync: jest.fn(),
    runAsync: jest.fn(),
    getFirstAsync: jest.fn()
  }))
}));

// Mock expo-secure-store
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn()
}));

// Mock expo-router
jest.mock('expo-router', () => ({
  Stack: { Screen: 'Screen' },
  useFocusEffect: jest.fn(),
  useRouter: jest.fn(() => ({ push: jest.fn() })),
  useLocalSearchParams: jest.fn(() => ({}))
}));


jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

require('react-native-reanimated').setUpTests();

// Mock expo-audio: il modulo nativo non esiste in Jest; la logica si prova con lettori finti iniettati.
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  createAudioPlayer: jest.fn(() => ({
    loop: false,
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    remove: jest.fn(),
    setActiveForLockScreen: jest.fn(),
    clearLockScreenControls: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() }))
  }))
}));


// Mock react-native-webview: la WebView non esiste in Jest; le props restano leggibili sulla View
// e i comandi iniettati si leggono da injectJavaScript.
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  const injectJavaScript = jest.fn();
  const WebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ injectJavaScript }));
    return React.createElement(View, { testID: 'webview', ...props });
  });
  return { __esModule: true, WebView, default: WebView, injectJavaScript };
});
