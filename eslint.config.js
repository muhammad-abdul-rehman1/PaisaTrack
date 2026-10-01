const expoConfig = require("eslint-config-expo/flat");

module.exports = [
  ...expoConfig.map(config => {
    if (config.rules && ('react-hooks/rules-of-hooks' in config.rules || 'react-hooks/purity' in config.rules)) {
      return {
        ...config,
        rules: {
          ...config.rules,
          "react-hooks/set-state-in-effect": "off",
          "react-hooks/purity": "off",
          "react-hooks/refs": "off",
        }
      };
    }
    return config;
  }),
  {
    ignores: ["dist/*", "node_modules/*", ".expo/*", "__tests__/*"],
  }
];
