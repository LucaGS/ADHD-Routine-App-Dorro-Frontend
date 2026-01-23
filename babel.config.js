module.exports = {
  presets: ['babel-preset-expo'],
  plugins: [
    // Required for react-native-reanimated and libraries built on top of it.
    'react-native-reanimated/plugin',
  ],
};
