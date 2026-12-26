// Only public callback identifiers belong in the client configuration.
module.exports = ({ config }) => {
  const facebook = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim()
  if (process.env.EXPO_PUBLIC_ACCOUNTS !== 'true' || !facebook || !/^\d+$/.test(facebook)) return config
  const schemes = Array.isArray(config.scheme) ? config.scheme : [config.scheme]
  return { ...config, scheme: [...new Set([...schemes, 'fb' + facebook])] }
}
