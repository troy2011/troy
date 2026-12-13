// Opt in only for tests that require an established, uninterrupted CPU/practice session.
// The first-play walkthrough and card-coach suites retain pristine browser storage.
module.exports = async function returningPlayer(page) {
    await page.addInitScript(() => localStorage.setItem('tarot-kingdom-table:cpu-card-coach-v1',
        JSON.stringify(['white', 'white-full', 'major-16-19',
            ...Array.from({length:22}, (_,i) => ['major-'+i, 'minor-'+i]).flat()])));
};
