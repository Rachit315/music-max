const mit = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

export const privacy = {
  title: 'Privacy',
  parts: [
    {
      heading: 'The short version',
      body: 'Music Max has no accounts, no ads, no analytics and no server of its own. What it sees stays on your phone.',
    },
    {
      heading: 'What it reads',
      body: 'The current song, artist, album, cover and position, as Spotify and Apple Music share them. If a music app shares its queue, that too. It has no access to your notifications or messages.',
    },
    {
      heading: 'What it stores',
      body: 'Your design choices, and copies of recent covers so they load quickly. Uninstalling the app deletes both.',
    },
    {
      heading: 'When it goes online',
      body: 'Only to download covers. For Spotify, it sends the song’s ID to Spotify to find its cover. For Apple Music, it uses the address the app provides. Those servers see an ordinary request from your phone. Nothing else is sent.',
    },
    {
      heading: 'Your choice',
      body: 'You can turn off “Display over other apps” in Android’s settings, or “Show on lock screen” in Music Max, at any time. The player then stops appearing.',
    },
  ],
};

export const credits = {
  title: 'Credits',
  parts: [
    {
      heading: 'Not affiliated',
      body: 'Music Max is independent. It is not made, endorsed or sponsored by Spotify or Apple. Spotify and Apple Music are trademarks of their owners.',
    },
    { heading: 'Song-change wave', body: 'Based on distortion-waves. Copyright (c) 2026 Jakub Antalik. MIT License.' },
    { heading: 'Liquid glass', body: 'Based on liquid-glass-studio. Copyright (c) 2024 Charles Yin. MIT License.' },
    {
      heading: 'App framework',
      body: 'React Native. Copyright (c) Meta Platforms, Inc. and affiliates. MIT License.\nExpo. Copyright (c) 2015-present 650 Industries, Inc. MIT License.\nAndroidX and Media3. Copyright The Android Open Source Project. Apache License 2.0, apache.org/licenses/LICENSE-2.0.',
    },
    {
      heading: 'Fonts',
      body: 'Tanker by Indian Type Foundry, ITF Free Font License.\nDoto, Audiowide and Courier Prime, SIL Open Font License 1.1, openfontlicense.org.',
    },
    { heading: 'MIT License', body: mit },
  ],
};
