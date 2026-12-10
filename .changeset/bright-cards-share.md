---
"@blockbro/website": minor
---

Share cards: links to the site now unfurl with a picture (Open Graph and X `summary_large_image`). With the private assets they show the game's own art: the home page's level screenshot with BlockBro in front of it, and the pitch on a cream panel. The home page (and every page without its own card) says "Carry it. Throw it. Stack it. Climb it." with "Play free in your browser"; the leaderboards have their own card; a player's page shows their name, player level, XP, levels cleared and best adventure time. Without the private assets (forks, CI) the cards draw the code-drawn pixel-art stand-ins instead. iOS gets a home-screen icon. `NEXT_PUBLIC_SITE_URL` sets the address the cards link from; unset, Vercel's production or branch address is used.
