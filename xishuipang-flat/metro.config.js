const {getDefaultConfig} = require('expo/metro-config')
const config = getDefaultConfig(__dirname)
config.resolver.assetExts.push('bts')
module.exports = config
