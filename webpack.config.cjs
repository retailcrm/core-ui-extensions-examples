const glob = require('glob')
const path = require('path')
const webpack = require('webpack')

const CSSExtractPlugin = require('mini-css-extract-plugin')
const CleanPlugin = require('clean-webpack-plugin').CleanWebpackPlugin
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const ManifestPlugin = require('webpack-manifest-plugin').WebpackManifestPlugin
const RemoveEmptyScriptsPlugin = require('webpack-remove-empty-scripts')
const TerserPlugin = require('terser-webpack-plugin')
const { VueLoaderPlugin } = require('vue-loader')
const VueI18nPlugin = require('@intlify/unplugin-vue-i18n/webpack')

require('dotenv').config({ path: '.env' })

const esbuildTarget = 'es2017'
const esbuildJsLoader = {
    loader: 'esbuild-loader',
    options: {
        loader: 'js',
        target: esbuildTarget,
    },
}
const esbuildTsLoader = {
    loader: 'esbuild-loader',
    options: {
        loader: 'ts',
        target: esbuildTarget,
    },
}
const esbuildTsxLoader = {
    loader: 'esbuild-loader',
    options: {
        loader: 'tsx',
        target: esbuildTarget,
    },
}

const cssExtractLoader = {
    loader: CSSExtractPlugin.loader,
    options: {
        esModule: false,
    },
}

const lessLoader = {
    loader: 'less-loader',
    options: {
        sourceMap: true,
    },
}

const cssModular = [cssExtractLoader, {
    loader: require.resolve('css-loader'),
    options: {
        modules: {
            localIdentName: '[local]_[hash:base64:5]',
            namedExport: false,
            exportLocalsConvention: 'as-is',
        },
        sourceMap: true,
        importLoaders: 1,
    },
}]

const cssRegular = [cssExtractLoader, {
    loader: require.resolve('css-loader'),
    options: {
        sourceMap: true,
        importLoaders: 1,
    },
}]

const entries = glob.sync('cases/*/index.ts').reduce((entries, file) => {
    const match = file.match(/^cases\/([^/]+)\/index\.ts$/)
    if (match) {
        entries[match[1]] = path.resolve(__dirname, file)
    }

    return entries
}, {})

const resolve = {
    extensions: [
        '.wasm',
        '.mjs',
        '.js',
        '.json',
        '.jsx',
        '.vue',
        '.ts',
        '.tsx',
    ],
}

const plugins = () => [
    new webpack.DefinePlugin({
        __VUE_OPTIONS_API__: JSON.stringify(false),
        __VUE_PROD_DEVTOOLS__: JSON.stringify(false),
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: JSON.stringify(true),
    }),
    new CleanPlugin(),
    new ManifestPlugin({
        writeToFileEmit: true,
    }),
    new CSSExtractPlugin({
        filename: 'extension.[contenthash:8].css',
        chunkFilename: 'extension.[contenthash:8].css',
    }),
    new RemoveEmptyScriptsPlugin(),
    new VueLoaderPlugin(),
    VueI18nPlugin({ defaultSFCLang: 'json' }),
    new webpack.ProgressPlugin(),
]

const rules = [{
    test: /\.(woff|woff2|ttf|eot|otf)$/,
    type: 'asset/resource',
    generator: {
        filename: 'fonts/[name].[contenthash:8][ext]',
    },
}, {
    test: /\.(png|jpg|jpeg|gif|ico|webp)$/,
    type: 'asset/resource',
    generator: {
        filename: 'images/[name].[contenthash:8][ext]',
    },
}, {
    test: /\.svg$/,
    use: ['vue-loader', path.resolve(__dirname, 'scripts/vue-svg-loader.cjs')],
}, {
    test: /\.m?js/,
    resolve: { fullySpecified: false },
}, {
    enforce: 'post',
    resourceQuery: /vue.*type=(?:template|script|scriptSetup)/,
    loader: '@omnicajs/vue-remote/webpack-loader',
}, {
    enforce: 'post',
    test: /\.remote\.(?:[cm]?[jt]sx?|vue)$/,
    loader: '@omnicajs/vue-remote/webpack-loader',
}, {
    test: /\.m?jsx?$/,
    exclude: /node_modules/,
    use: [esbuildJsLoader],
}, {
    test: /\.tsx?$/,
    exclude: /node_modules/,
    use: [esbuildTsLoader],
}, {
    resourceQuery: /vue&type=script/,
    oneOf: [{
        resourceQuery: /lang=ts/,
        use: [esbuildTsLoader],
    }, {
        resourceQuery: /lang=tsx/,
        use: [esbuildTsxLoader],
    }, {
        use: [esbuildJsLoader],
    }],
}, {
    test: /\.css$/,
    oneOf: [{
        resourceQuery: /module/,
        use: cssModular,
    }, {
        use: cssRegular,
    }],
}, {
    test: /\.less/,
    oneOf: [{
        resourceQuery: /module/,
        use: [...cssModular, lessLoader],
    }, {
        use: [...cssRegular, lessLoader],
    }],
}, {
    test: /\.vue$/,
    use: [{
        loader: 'vue-loader',
    }, {
        loader: '@omnicajs/vue-remote/webpack-loader',
    }],
}]

const optimization = {
    minimize: true,
    minimizer: [
        new TerserPlugin(),
        new CssMinimizerPlugin({
            minimizerOptions: {
                preset: [
                    'default',
                    {
                        discardComments: {
                            removeAll: true,
                        },
                    },
                ],
            },
        }),
    ],
}

const cache = {
    type: 'filesystem',
    buildDependencies: { config: [__filename] },
}

const stats = {
    assets: false,
    builtAt: false,
    children: false,
    chunks: false,
    errorDetails: true,
    errorStack: true,
    entrypoints: true,
    hash: false,
    modules: false,
    publicPath: false,
    reasons: false,
    source: false,
    timings: true,
    version: false,
    warnings: false,
}

module.exports = (env, argv) => {
    const isProduction = argv.mode === 'production'

    return Object.keys(entries).map(name => ({
        mode: isProduction ? 'production' : 'development',

        context: __dirname,

        entry: {
            [name]: entries[name],
        },

        output: {
            filename: 'extension.[fullhash].js',
            chunkFilename: 'extension.[fullhash].js',
            path: path.resolve(__dirname, path.join('dist', name)),
            pathinfo: true,
            publicPath: './',
        },

        devtool: isProduction ? false : 'inline-source-map',

        resolve,

        plugins: [
            ...plugins(),
            new HtmlWebpackPlugin({
                title: `UI Extension: ${name}`,
                filename: 'index.html',
            }),
        ],

        module: { rules },

        ...(isProduction ? { optimization } : { cache }),

        performance: { hints: false },
        stats,
    }))
}
