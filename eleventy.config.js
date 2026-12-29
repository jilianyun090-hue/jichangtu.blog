export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy('src/assets');
  eleventyConfig.addPassthroughCopy('src/styles');
  eleventyConfig.addPassthroughCopy('src/c8e4b91d3a7f46028e5d19a4f2c6b703.txt');
  eleventyConfig.addPassthroughCopy({ '_ts_dist': 'scripts' });

  eleventyConfig.addFilter('padOrder', (num) => String(num).padStart(2, '0'));
  eleventyConfig.addFilter('initials', (str) => String(str || '').slice(0, 2));
  eleventyConfig.addFilter('isoDate', (dateStr) => {
    if (!dateStr) return '2026-12-22';
    return new Date(dateStr).toISOString().split('T')[0];
  });
  eleventyConfig.addFilter('rfc822Date', (dateStr) => {
    return new Date(dateStr || '2026-12-22T00:00:00Z').toUTCString();
  });
  eleventyConfig.addFilter('jsonString', (val) => JSON.stringify(val));
  eleventyConfig.addFilter('sliceArray', (arr, start, end) => (Array.isArray(arr) ? arr.slice(start, end) : []));
  eleventyConfig.addFilter('findBySlug', (arr, slug) => (Array.isArray(arr) ? arr.find((x) => x.slug === slug) : null));
  eleventyConfig.addFilter('whereField', (arr, key, val) =>
    Array.isArray(arr) ? arr.filter((x) => x[key] === val) : []
  );

  eleventyConfig.addCollection('fieldnotes', (api) => {
    return api.getFilteredByGlob('src/fieldnotes/*.md').sort((a, b) => (a.data.order || 99) - (b.data.order || 99));
  });

  eleventyConfig.addWatchTarget('src/styles/');
  eleventyConfig.addWatchTarget('_ts_dist/');

  return {
    dir: {
      input: 'src',
      includes: '_includes',
      data: '_data',
      output: '_site',
    },
    templateFormats: ['njk', 'md', 'html'],
    htmlTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk',
  };
}
