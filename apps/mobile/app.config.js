const appJson = require('./app.json');

module.exports = () => ({
  ...appJson.expo,
  owner: 'ayomight',
  extra: {
    ...appJson.expo.extra,
    eas: { projectId: '062d71ad-84a8-4d80-b813-3a76a706005a' },
  },
  android: {
    ...appJson.expo.android,
    package: 'com.ayomidade.donreach',
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
    config: {
      ...appJson.expo.android?.config,
      googleMaps: {
        apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '',
      },
    },
  },
});
