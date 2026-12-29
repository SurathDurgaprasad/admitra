// Where the studio page finds its API (optional). Leave apiBase empty when the page and the API share a
// site (the Docker image, the Render web service, the Cloudflare Worker). On GitHub Pages with apiBase
// empty there is no API, so the template engine runs right in the browser and Claude keys are not used.
// To let the Pages site use Claude, point it at your Render web service, for example:
//   window.ADMITRA_CONFIG = { apiBase: 'https://admitra.onrender.com' };
// The Pages workflow writes this file from the repository variable ADMITRA_API_BASE when it is set.
window.ADMITRA_CONFIG = { apiBase: '' };
