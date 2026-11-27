# Netflix Map

![alt text](netflix-map.png)

A world map showing the production countries for the 100 most viewed movies and 100 most viewed series on Netflix.

Each movie/show can have more than one producing country, so they can count more than once.

The United States of America is the country with the most movies/series produced: 146. The United Kingdom is the second one, with 16. As such, a logarithmic color scale is used to avoid over-highlighting the United States.

On hover, each country has a tooltip with the country name, the total number of movies/series produced and their names (with 10 as their maximum).

To make the map load faster, and avoid unnecessary API calls, a CSV with the TMDB data was downloaded and is used to paint the data.

Three buttons allow the user to filter the results to show only the movies, TV shows or both.

The map is made using the 09_world-map and 11_netflix-map code as a base.

NOTE: The "Lune de miel avec ma mère" is missing the "è" character from the CSV.