# Paint With X-rays

Draw a tumor. The computer works out every beam that treats it, and you find out which shapes can't be painted.

![The same tumor treated with 1, 4 and 36 beams. With one beam, everything in line with the tumor gets hit. With 36, the damage is spread thin.](docs/one-four-thirty-six.jpg)

*The same tumor with 1, 4 and 36 beams. Red is the tumor. Black is something the beams should stay away from, like a spinal cord.*

An X-ray beam does damage all the way through the body. To treat something in the middle, doctors send weak beams in from many sides and let them add up where they cross. Since the 1990s, each beam can also be shaped so that some parts are stronger than others. Nobody could work out thousands of strengths by hand, so a computer does it backwards: you say what you want, and it finds the beams.

This does that in a browser, for a flat body made of water.

## Things to try

- **One beam, then 36.** The damage doesn't go away. It gets shared by more of the body.
- **The ring.** The hole in the middle stays almost empty even though it is completely surrounded.
- **Two spots.** The tissue between them can't be saved, because beams that reach both have to cross it.
- **Let beams take radiation away.** Now almost everything is perfect, and impossible. A beam can add radiation. It can never remove any. That one rule is why treatment has side effects that better computers can't fix.

## Run it

Open `docs/index.html` through any web server, such as `python -m http.server`. There is nothing to install.

## How it works

A beam is a row of 80 thin pencils. Each pencil fades by about 4.5% per centimetre of water. The film is a grid of 100 by 100 squares.

1. Add up what every pencil does to every square.
2. Compare the film with the drawing. Missing the tumor or hitting the black part counts a lot. Hitting anything else counts a little.
3. Turn the pencils that caused the mistakes up or down, but never below zero.
4. Do it again, about 260 times.

Step 3 sends the mistakes back along the beams they came from. A CT scan builds a picture in nearly the same way.

## How I checked it

`npm test` runs 8 checks. The one that matters most uses an answer that was worked out by hand. In 1982, [Brahme, Roos and Lax](https://doi.org/10.1088/0031-9155/27/10/002) solved the math for a beam that spins all the way around a round body. For an even ring with an empty hole, and ignoring fading, their kind of solution says every pencil that would cross the hole is off, and the rest have a strength of x / √(x² − r²), where r is the size of the hole.

The computer here was never told that. It found the same beam to within 7%, and nothing went through the hole.

## What it leaves out

- **Three dimensions, bones and lungs.** Everything is flat water.
- **Scatter.** Real beams blur at the edges and build up under the skin before they reach full strength.
- **Movement.** Real tumors move when you breathe.
- **Doctors' rules.** Real plans have limits for each organ. This only has "keep safe."

Do not use it to think about anyone's real treatment.

There are other teaching tools where you aim beams at a tumor yourself, like [Treat the tumour](https://spark.iop.org/sites/default/files/media/documents/Student%20activity%20-%20treat%20the%20tumour_0.doc) from the Institute of Physics. I haven't found one where you draw any shape and the page works the beams out.

## Reading

- Brahme, 1988. [Optimization of stationary and moving beam radiation therapy techniques](https://doi.org/10.1016/0167-8140(88)90167-3). Starting from the dose you want and working back to the beams.
- Bortfeld, 2006. [IMRT: a review and preview](https://doi.org/10.1088/0031-9155/51/13/R21). How shaped beams went from an idea to normal treatment.

The yellow that turns blue is copied from real radiation film, which darkens where the dose lands. Hospitals use it to check machines.

Fonts are Archivo Narrow and Covered By Your Grace, both open source (`docs/fonts`). MIT license.
