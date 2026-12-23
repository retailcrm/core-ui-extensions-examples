const { optimize } = require('svgo')

module.exports = function vueSvgLoader(source) {
    const { data } = optimize(source, {
        path: this.resourcePath,
        plugins: ['preset-default', 'removeViewBox'],
    })

    return `<template>${data}</template>`
}
