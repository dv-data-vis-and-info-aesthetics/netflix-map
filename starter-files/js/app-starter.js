// ████████████████████████████████████████████████████████████████████████████
// ██                                                                        ██
// ██   1  ·  MAIN                                                           ██
// ██                                                                        ██
// ████████████████████████████████████████████████████████████████████████████

async function main() {

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.1  │  BASE MAP                                                ║
  // ╚══════════════════════════════════════════════════════════════════╝

  const countries = await d3.json('../data/countries.geojson')
  const map = L.map('map').setView([20, 0], 2)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map)

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.2  │  LOAD NETFLIX MOVIES & TV SHOWS                          ║
  // ╚══════════════════════════════════════════════════════════════════╝

  const movies = (await d3.csv('../data/NetflixMovies_added.csv')).map((d) => ({
    title: d.Title,
    type: 'movie',
    views: +d.Views,
    imdb_id: d.tconst,
  }))
  const shows = (await d3.csv('../data/NetflixTV_summaries.csv')).map((d) => ({
    title: d.name,
    type: 'tv',
    views: +d.views,
    imdb_id: d.imdb_id,
  }))
  console.log('movies', movies.length, 'shows', shows.length)

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.3  │  KEEP THE MOST-WATCHED TITLES                            ║
  // ╚══════════════════════════════════════════════════════════════════╝

  const top = (list) => list
    .filter((d) => d.imdb_id)
    .sort((a, b) => d3.descending(a.views, b.views))
    .slice(0, 100)
  const titles = [...top(movies), ...top(shows)]
  console.log('titles to look up', titles.length)

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.4  │  ASK TMDB WHERE A TITLE WAS PRODUCED                     ║
  // ╚══════════════════════════════════════════════════════════════════╝

  async function countriesFor(imdb_id) {
    const options = {
      method: 'GET',
      headers: { accept: 'application/json', Authorization: `Bearer ${TMDB_TOKEN}` },
    }
    const found = await (await fetch(
      `https://api.themoviedb.org/3/find/${imdb_id}?external_source=imdb_id`, options
    )).json()
    const match = found.movie_results?.[0] || found.tv_results?.[0]
    if (!match) return []
    const type = found.movie_results?.[0] ? 'movie' : 'tv'

    const details = await (await fetch(
      `https://api.themoviedb.org/3/${type}/${match.id}`, options
    )).json()
    return details.production_countries || []
  }

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.5  │  FIND THE PRODUCTION COUNTRIES OF EVERY TITLE            ║
  // ╚══════════════════════════════════════════════════════════════════╝

  // At first, the code did all the requests each time the page loaded.
  // To make the map faster, that approach is now commented out.
  // The current approach gets the API response once and saves it as a CSV.


  // ├─ 1.5.1 Old version: API requests on load

  
  // const looked_up = []
  // for (const [i, t] of titles.entries()) {
  //   d3.select('#loader-text').text(`Looking up ${i + 1} of ${titles.length}`)
  //   const produced_in = await countriesFor(t.imdb_id)
  //   if (produced_in.length > 0) {
  //     looked_up.push({ ...t, countries: produced_in.map((c) => c.name) })
  //   }
  //   await wait(25)
  // }

  
  // ├─ 1.5.2 Current version: download the CSV once
  //          (Code is commented out after the first download)

  // const rows = looked_up.map((t) => ({
  //   ...t, countries: t.countries.join(';')
  // }))
  // const csv_text = d3.csvFormat(rows)
  // const file = new Blob([csv_text], { type: 'text/csv' })
  // d3.select('body')
  //   .append('a')
  //   .attr('href', URL.createObjectURL(file))
  //   .attr('download', 'netflix_look_up.csv')
  //   .node().click()


  // ├─ 1.5.3 Current version: read the CSV
  //          Split the country names in the country column
  //          Rename "United States" as "United States of America"

  const looked_up = (await d3.csv('../data/netflix_look_up.csv')).map((d) => ({
    ...d,
    views: +d.views,
    countries: d.countries.split(';').map((c) => c === 'United States' ? 'United States of America' : c)
  }))
  d3.select('#loader').classed('hidden', true)
  console.log('looked up', looked_up)

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.6  │  GROUP TITLES BY COUNTRY NAME                            ║
  // ╚══════════════════════════════════════════════════════════════════╝

  function byCountry(list) {
    const groups = new Map()
    for (const t of list) {
      for (const country of t.countries) {
        if (!groups.has(country)) groups.set(country, [])
        groups.get(country).push(t.title)
      }
    }
    return groups
  }

  // Console checker to see which TMDB names are not on our map?
  const map_names = new Set(countries.features.map((f) => f.properties.ADMIN))
  const all_groups = byCountry(looked_up)
  console.log('not on the map:', [...all_groups.keys()].filter((n) => !map_names.has(n)))

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.7  │  COLOR THE COUNTRIES                                     ║
  // ╚══════════════════════════════════════════════════════════════════╝

  let country_layer = null
  function renderMap(list) {
    const groups = byCountry(list)
    const color = d3.scaleSequentialLog()
      .domain([1, d3.max(groups.values(), (v) => v.length)])
      .interpolator(d3.interpolatePuRd)

    if (country_layer) map.removeLayer(country_layer)
    country_layer = L.geoJSON(countries, {
      style: (feature) => {
        const made = groups.get(feature.properties.ADMIN) || []
        return {
          color: '#666',
          weight: 1,
          fillColor: made.length > 0 ? color(made.length) : '#f0f0f0',
          fillOpacity: made.length > 0 ? 0.8 : 0.3,
        }
      },

      // Hover for the titles for the countries with titles: country name, count and up to 10 titles.
      onEachFeature: (feature, layer) => {
        const made = groups.get(feature.properties.ADMIN) || []
        if (made.length === 0) return
        const items = made.slice(0, 10).map((t) => `<li>${t}</li>`).join('')
        layer.bindTooltip(
          `<h3>${feature.properties.ADMIN}</h3>
            <div class="count">${made.length} title${made.length === 1 ? '' : 's'}</div>
            <ul>${items}</ul>`,
          { sticky: true }
        )
      },
    }).addTo(map)
  }
  renderMap(looked_up)

  // ╔══════════════════════════════════════════════════════════════════╗
  // ║  1.8  │  BUTTON MENU                                             ║
  // ╚══════════════════════════════════════════════════════════════════╝

  function show(button, type) {
    d3.selectAll('#controls button').classed('active', false)
    d3.select(button).classed('active', true)
    renderMap(type === 'all' ? looked_up : looked_up.filter((t) => t.type === type))
  }
  d3.select('#btn-all').on('click', (event) => show(event.target, 'all'))
  d3.select('#btn-movie').on('click', (event) => show(event.target, 'movie'))
  d3.select('#btn-tv').on('click', (event) => show(event.target, 'tv'))

}

// ████████████████████████████████████████████████████████████████████████████
// ██                                                                        ██
// ██   2  ·  HELPERS                                                        ██
// ██                                                                        ██
// ████████████████████████████████████████████████████████████████████████████

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// ████████████████████████████████████████████████████████████████████████████
// ██                                                                        ██
// ██   3  ·  RUN                                                            ██
// ██                                                                        ██
// ████████████████████████████████████████████████████████████████████████████

main()