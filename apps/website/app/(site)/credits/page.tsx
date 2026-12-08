import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { LICENSE_URL, SOURCE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Credits and licences" };

/** Godot's LICENSE.txt, which its MIT licence asks every copy of the engine to carry. */
const GODOT_MIT_LICENSE = `Copyright (c) 2014-present Godot Engine contributors (see AUTHORS.md).
Copyright (c) 2007-2014 Juan Linietsky, Ariel Manzur.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

export default function CreditsPage() {
  return (
    <Prose>
      <h1>Credits and licences</h1>
      <p>
        BlockBro is made by its authors and contributors. This page lists what the game and this website are built
        from, and the licence each part comes under: our own work, open licences, and the level art we licensed.
      </p>

      <h2>Code</h2>
      <p>
        The code of the game, its server and this website is open source under the{" "}
        <a href={LICENSE_URL}>GNU Affero General Public License, version 3</a> (AGPL-3.0). You can read it, change it
        and share it under the same terms. The <a href={SOURCE_URL}>source code</a> is public.
      </p>

      <h2>Art</h2>
      <p>
        BlockBro’s characters, keys and doors are © the BlockBro authors, all rights reserved for now; the code’s
        licence does not cover them. The levels are drawn with the 2D Platformer Tileset and Arkham Interactive’s
        Toony Skies from the Unity Asset Store, used under the Asset Store’s licence, which lets them ship inside the
        game but not be shared on their own. The pictures on this website are screenshots of the game.
      </p>

      <h2>Music and sound</h2>
      <p>
        The music and the jump and running sounds come from the first version of BlockBro. The other sound effects are
        made by the game itself, in code.
      </p>

      <h2>Font</h2>
      <p>
        <a href="https://github.com/hafontia/Fredoka-One">Fredoka</a>, copyright 2016 The Fredoka Project Authors, used
        under the <a href="https://openfontlicense.org/">SIL Open Font License, version 1.1</a>. The game and this
        website use the same font files.
      </p>

      <h2>Game engine</h2>
      <p>
        BlockBro runs on the <a href="https://godotengine.org/">Godot Engine</a>, under the MIT licence. Godot also
        includes third-party libraries under their own licences, listed on{" "}
        <a href="https://godotengine.org/license/">Godot’s licence page</a>.
      </p>
      <details className="rounded-lg border-thick border-border bg-card p-4">
        <summary className="cursor-pointer rounded-sm font-semibold">Godot Engine licence (MIT)</summary>
        <pre className="mt-4 overflow-x-auto text-sm whitespace-pre-wrap">{GODOT_MIT_LICENSE}</pre>
      </details>

      <h2>Key and door colours</h2>
      <p>
        The colours of keys and doors start from the Okabe–Ito palette for colour-blind-friendly design, and every key
        also carries a number and a shape.
      </p>

      <h2>This website</h2>
      <p>
        Built with Next.js, React and Tailwind CSS (MIT), Radix UI (MIT), components in the style of shadcn/ui (MIT) and
        Lucide icons (ISC).
      </p>
    </Prose>
  );
}
