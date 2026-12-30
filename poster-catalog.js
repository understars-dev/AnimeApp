const posterCatalog = (() => {
    const entries = [
        {
            id: 'tt2560140',
            names: ['Attack on Titan', 'Атака титанов', 'Вторжение титанов', 'Shingeki no Kyojin'],
            year: '2013',
            genres: 'Action,Adventure,Animation',
            url: 'https://m.media-amazon.com/images/M/MV5BZjliODY5MzQtMmViZC00MTZmLWFhMWMtMjMwM2I3OGY1MTRiXkEyXkFqcGc@._V1_.jpg'
        },
        {
            id: 'tt22248376',
            names: ["Frieren: Beyond Journey's End", 'Провожающая в последний путь Фрирен', 'Sôsô no Furîren'],
            year: '2023',
            genres: 'Adventure,Animation,Comedy',
            url: 'https://m.media-amazon.com/images/M/MV5BZTI4ZGMxN2UtODlkYS00MTBjLWE1YzctYzc3NDViMGI0ZmJmXkEyXkFqcGc@._V1_FMjpg_UX1000_.jpg'
        }
    ];
    const normalize = value => String(value || '').trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ');
    function find({ imdbUrl, name, year }) {
        if (imdbUrl) {
            const id = imdbUrl.match(/\/title\/(tt\d+)\b/i)?.[1];
            return entries.find(entry => entry.id === id);
        }
        const start = String(year || '').match(/\d{4}/)?.[0];
        return entries.find(entry => (!start || start === entry.year) &&
            entry.names.some(alias => normalize(alias) === normalize(name)));
    }
    return { find, byId: id => entries.find(entry => entry.id === id) };
})();

if (typeof module !== 'undefined') module.exports = posterCatalog;
