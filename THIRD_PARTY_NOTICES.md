# Third-party notices

The repository contains no third-party source code, art, audio, fonts or models. It names the packages
below, and package managers fetch them. Characters, places and signs in the browser game are drawn by its own code.

## Game

| Package | Version | Terms |
| --- | --- | --- |
| Unity packages in `Packages/manifest.json` | see there | Unity Companion License or Unity Package Distribution License, stated in each package |
| Newtonsoft.Json, inside `com.unity.nuget.newtonsoft-json` | 13, package 3.2.2 | MIT |

The terms of every Unity package have to be checked in the editor before a build is given to others.

## Browser game

A built game contains these, so whoever passes it on has to pass on their licence texts too.

| Part | Version | Licence |
| --- | --- | --- |
| three.js | 0.188.0 | MIT |
| MediaPipe Tasks Vision | 1.5.0 | Apache-2.0 |
| Pose Landmarker Lite, a model by Google, fetched from its official address and checked by its hash | float16, 1 | Apache-2.0 |
| Bricolage Grotesque, from Fontsource | 6.0.0 | OFL-1.1 |
| Inter, from Fontsource | 6.0.0 | OFL-1.1 |

Used to build and test only: Vite, TypeScript, Vitest, ESLint, typescript-eslint and Playwright, all MIT or
Apache-2.0. The container is built on the official Node.js image, with Node.js (MIT) and Alpine packages under
their own licences.

## Server image

Licences as stated by the installed packages, read from the running container on 26 December 2026.

| Licence | Packages |
| --- | --- |
| MIT | alembic, annotated-doc, annotated-types, anyio, argon2-cffi, argon2-cffi-bindings, fastapi, h11, Mako, pydantic, pydantic-core, pydantic-settings, PyJWT, SQLAlchemy, typing-inspection |
| MIT-0 | cffi |
| BSD-3-Clause | click, idna, MarkupSafe, pycparser, python-dotenv, starlette, uvicorn |
| Apache-2.0 | opentelemetry-api, tzdata |
| PSF-2.0 | typing-extensions |
| LGPL-3.0-only | psycopg, psycopg-binary |

psycopg is used as an unchanged library, which the LGPL allows without affecting the server's own
code. Whoever passes on the image has to pass on its licence text too.

The image is built on the official Python image, so it also contains Python 3.12 (PSF-2.0) and Debian 13
packages under their own licences, listed in `/usr/share/doc` inside the image.

PostgreSQL runs from its official image under the PostgreSQL License.

## Tests only

NUnit (MIT), NUnit3TestAdapter (MIT) and Microsoft.NET.Test.Sdk (MIT).

`tools/PoseCheck` uses the BlazePose models from
[Unity's page on Hugging Face](https://huggingface.co/unity/inference-engine-blaze-pose) (Apache-2.0),
ONNX Runtime (MIT), NumPy (BSD-3-Clause, small parts under other licences) and Pillow (MIT-CMU).
Whoever runs it installs them. None of them is part of the repository or the game.
`RecordedAnswer.cs` holds numbers that the models returned for a drawn figure.
