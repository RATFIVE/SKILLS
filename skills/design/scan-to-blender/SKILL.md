---
name: "scan-to-blender"
description: "Baut aus 3D-Model-Anything-iPhone-Scans (RoomPlan-JSON, LiDAR-Mesh, posierte Fotos) fotorealistische, editierbare Blender-Räume und verfeinert sie per Foto-Vergleich mit passenden Kameras."
---

# Scan to Blender

Blender-Fassung von `scan-to-threejs` (github.com/wesbos/3d-model-anything). Die gescannte Geometrie
liefert die **Maße**, die posierten Fotos liefern das **Aussehen**. Gebaut wird editierbare
Blender-Geometrie, die immer wieder gegen beides geprüft wird. Die Konvertierung ergibt nur ein
vermessenes Grundgerüst. Wie echt das Ergebnis aussieht, entscheiden Modellierung, Materialien,
Licht und die Vergleichsschleife. Das ist iterative Rekonstruktion, kein Ein-Klick-Konverter.

## 0. Einrichtung

- **Mess-Skripte aus dem Original** (unverändert weiterverwenden):
  `git clone --depth 1 https://github.com/wesbos/3d-model-anything` und
  `S=<clone>/.agents/skills/scan-to-threejs/scripts`. Gebraucht werden `bundle_plan.py`,
  `bundle_to_room.py`, `house_to_rooms.py`, `prepare_photos.py`, `photos_for.py`,
  `lights_from_photos.py`, `fetch_textures.py`, `mesh_probe.py`, `reconstruct_bundle.py`.
  Python 3 mit Pillow; für Tiefe/Mesh zusätzlich NumPy und Open3D (in einer venv, nicht systemweit).
- **Blender-Skripte dieses Skills:** `B=<arbeitsordner>/blender-scripts`. Fehlen dort
  `room_to_blender.py` oder `blender_compare.py`, schreibe sie wortgetreu aus Anhang A und B.
- **Blender 4.2 oder neuer** (AgX, Eevee Next, `wm.ply_import`). Zwei Arten, Code auszuführen:
  - **Blender-MCP-Werkzeug** (z. B. `execute_blender_code`) in der laufenden Instanz:
    `ns = {}; exec(open('<B>/room_to_blender.py').read(), ns); ns['build']('<room.json>', photos_dir=..., ref=...)`
    (eigenes Namespace-Dict, damit die Funktionen sich gegenseitig finden).
    Vorher den Nutzer fragen, ob in die offene Datei gebaut werden darf, oder mit
    `bpy.ops.wm.read_homefile(use_empty=True)` eine leere Datei anlegen und sofort unter neuem Namen speichern.
  - **CLI** (gut für Batch-Renders und parallele Arbeit):
    `blender -b raum.blend -P "$B/room_to_blender.py" -- room.json --photos fotos/ --save raum.blend`.
- Persönliche Scans, Fotos und Renders nie veröffentlichen oder einchecken.

## 1. Koordinaten

`room.json` (aus `bundle_to_room.py`): Meter, **+Y oben**, Boden y = 0, Wände an X/Z ausgerichtet.
Blender: **+Z oben**. Einzige Abbildung, überall gleich:

```text
room (x, y, z)  ->  Blender (x, -z, y)          # echte Rotation, det = +1
```

Die "Nord"-Wand (room −z) liegt damit bei Blender +Y. Möbel-Fronten zeigen nach Blender **lokal −Y**,
`rotation_euler.z = rotY` aus `room.json`. Ein Raumpunkt aus einem Original-Skript (`photos_for.py`,
`mesh_probe.py`, `lights_from_photos.py`) wird vor der Verwendung in Blender immer umgerechnet.
Session-Daten (Roh-PLY `mesh/room-N.ply`) brauchen zusätzlich `worldToRoom`:
`Matrix_blender = Y2Z @ worldToRoom` (spaltenweise gespeicherte 4×4-Matrix). Mehrere Räume eines Hauses:
`roomToHouse` aus `house_to_rooms.py` auf ganze Raum-Collections anwenden, nie Sessions anhand
gleicher Raumnamen ausrichten.

## 2. Messen (vor jeder Modellierung)

```sh
python3 "$S/bundle_plan.py" captures/mein-raum --room 0 -o work/plan.png        # Grundriss, Fotopositionen, Abdeckung
python3 "$S/bundle_to_room.py" captures/mein-raum --room 0 -o work/room.json --plan work/room-plan.png
python3 "$S/prepare_photos.py" captures/mein-raum work/room.json work/photos --max-edge 2048
python3 "$S/reconstruct_bundle.py" captures/mein-raum --room work/room.json -o work/recon   # farbiges Referenz-Mesh
python3 "$S/lights_from_photos.py" captures/mein-raum work/room.json --ceiling 2.45      # Deckenleuchten
```

- Raumindex aus `manifest.json` wählen (0 ist nur ein Beispiel). Ganze Häuser über `house_to_rooms.py`.
  Format-Details: `references/house-capture.md` im Original.
- `prepare_photos.py` dreht die Sensorbilder genau einmal aufrecht und benennt sie `0000.jpg …` in der
  Reihenfolge von `room.json["photos"]`. Nie zusätzlich nach EXIF drehen. Für Blender `--max-edge 2048`,
  damit Overlays und Textur-Ausschnitte scharf bleiben.
- Deckenhöhe, Unterzüge und Stufen aus dem Mesh holen (RoomPlan kennt nur flache Decken):
  `python3 "$S/mesh_probe.py" work/recon/scan_room.ply x0 x1 y0 y1 z0 z1 --slices`. Das liefert auch
  exakte Möbelmaße (Tischplattenhöhe = dichtes Band nach oben zeigender Punkte).
- Für jede Wand und jedes Objekt die 3 besten Fotos suchen statt Hunderte durchzublättern:
  `python3 "$S/photos_for.py" work/room.json x y z --n 5` (Raumkoordinaten!).
- Unsicherheit notieren statt Maße erfinden. RoomPlan-Boxen sind Hüllvolumen, keine Möbel.

## 3. Grundgerüst in Blender

```python
ns = {}; exec(open(B + '/room_to_blender.py').read(), ns)
ns['build']('work/room.json', photos_dir='work/photos', ref='work/recon/scan_room.ply',
      ref_frame='room', thickness=0.12, ceiling=2.45)
```

Erzeugt unter `SCAN <name>`:

| Collection | Inhalt |
|---|---|
| `SCAN Shell` | eine Wandscheibe pro Wand (Innenfläche exakt auf der Scan-Ebene, Dicke nach außen, Überlappung an Innenecken, 0 an Außenecken), Türen/Fenster als Boolean (Exact, Laibungen bekommen `Trim`), Glas-Platzhalter, Boden und Decke mit Solidify (keine Lichtlecks) |
| `SCAN Cutters` | Boolean-Körper der Öffnungen (Drahtgitter, nicht gerendert) |
| `SCAN Blockout` | RoomPlan-Objekte als halbtransparente Boxen mit `category` und `size_whd` |
| `SCAN Cameras` | `PhotoCam_NNNN` pro Foto: Position, Blickrichtung, vertikales FOV; das Foto als Kamera-Hintergrund (Deckkraft 0,5, vorn) = Overlay-Modus |
| `SCAN Ortho` | Orthografische Kameras `Ortho_top`, `Ortho_n/s/e/w` für Grundriss und Wandansichten |
| `SCAN Reference` | farbiges Scan-Mesh (unbeleuchtet, nicht anklickbar, nicht gerendert) |

Außerdem: Cycles mit GPU, Denoising, AgX, Clamp, 12 Bounces, Metrik, Sky-Texture als Platzhalter.
Das Skript besitzt **nur** `SCAN *`-Collections und baut nur die angeforderten `parts` neu
(`ns['build'](..., parts=('cameras',))` usw.). Alle Handarbeit liegt in `ROOM <bereich>`-Collections.
Schnellste ehrliche Ausrichtungsprüfung: durch eine `PhotoCam` schauen (Numpad 0). Foto, Referenz-Mesh
und Wände müssen deckungsgleich sein, bevor Details entstehen.

## 4. Modellieren

Reihenfolge: Boden, Wandebenen, Öffnungen, Deckenstufen und Unterzüge, Objektmaße, dann Details.
Der Detailgrad richtet sich nach dem Wunsch des Nutzers; "wie echt" heißt Detailpass für jedes sichtbare Objekt.

**Architektur**
- Wandscheiben aus `SCAN Shell` nach `ROOM Shell` duplizieren, wenn Handarbeit beginnt, und dort weiterarbeiten
  (Booleans erst am Ende anwenden). Unterzüge/Soffits als Boxen entlang der betroffenen Wände
  (RoomPlan meldet dort die niedrigere Wandhöhe; Tiefe aus Fotos, oft ca. 0,45 m).
- Fußleisten, Deckenleisten, Tür- und Fensterbekleidungen: Kurve entlang der Wand + Profil-Kurve als
  `Bevel → Object` (oder Geometry Nodes *Curve to Mesh*). Profil aus Fotos abzeichnen, an Innenecken
  überlappen lassen. Türblatt, Zarge, Drücker, Fensterrahmen, Fensterbank, Steckdosen und Schalter
  modellieren; das sind die Dinge, an denen man einen Fake erkennt.
- Fenster: Rahmen und Flügel modellieren, Glas mit echter Dicke (Principled, Transmission 1, IOR 1,5).
  Außen ein HDRI oder ein Foto-Hintergrund auf einer Ebene, damit der Blick nach draußen stimmt.

**Möbel und Objekte** (Blockout-Box = Hüllvolumen; echte Form aus Fotos, echte Maße recherchieren)
- Alles Harte: Modell mit realen Kanten, dann **Bevel-Modifier** (2–3 Segmente, 1–5 mm, *Harden Normals*)
  + *Weighted Normal*. Ohne Kantenradien wirkt nichts echt.
- Polster: Box mit Subdivision + Cloth-Simulation mit Druck (*Pressure*) für Kissen; Sofas = Sockel +
  Armlehnen + Sitzkissen mit 6 mm Fugen + leicht gekippte Rückenkissen; Nähte über Edge-Loops + Crease
  oder eine Naht-Kurve.
- Decken, Vorhänge, Überwürfe: Cloth-Simulation über die Kollisionsobjekte fallen lassen, dann anwenden.
- Drehkörper (Lampenschirme, Schalen, Vasen): Profil + **Screw**-Modifier. Gebogene Rohre: Kurve mit Bevel-Tiefe.
- Kleinkram (Bücher, Spielzeug, Kabel): Geometry Nodes mit Seed statt 60 Objekte von Hand; erkennbare
  Einzelstücke aber einzeln nach Foto nachbauen.
- Platzierung nach Grundfläche aus `Ortho_top`; Wandobjekte (Bilder, TV, Regale) der Wand-Collection zuordnen.

## 5. Materialien

- Nur **Principled BSDF**, physikalisch plausible Werte (Metall 0/1, keine reine Schwarz-/Weiß-Albedo:
  Albedo 0,03–0,85).
- PBR-Texturen (CC0): `python3 "$S/fetch_textures.py" search oak carpet leather`, Kontaktbogen prüfen
  (`sheet`), dann `get work/tex name=polyhaven:asset[:neutral]`. Für Stoffe/Teppich/Leder `:neutral`
  verwenden und die Farbe im Material aus dem Foto setzen. Alternativ das Poly-Haven-Add-on oder den
  Asset-Browser in Blender.
- **Maßstabstreue:** Textur-Koordinate *Object* (Objekte mit angewandter Skalierung) + Image Texture
  *Box*-Projektion, Blend 0,2, Mapping-Skalierung in Kacheln pro Meter. Dann ist die Maserung auf allen
  Objekten gleich groß. Echte Größen: Dielenbreite, Fliesenmaß, Stoffbindung aus dem Foto ablesen.
- Farbe: Scan-/Fotofarben sind durch das Kameralicht dunkler. Farbe im Foto an einer neutral
  beleuchteten Stelle messen, etwa ×1,3–1,4 aufhellen, dann im Vergleich nachstellen.
- **Variation statt Perfektion:** Roughness mit leichtem Rauschen oder Grunge-Map modulieren,
  minimale Bump-Struktur bei Putz/Lack, Abnutzung an Kanten (Pointiness/AO-Maske). Dezent bleiben.
- Labels, Poster, Bildschirme, Buchrücken: Fotoausschnitt mit PIL perspektivisch entzerren
  (`Image.transform(..., Image.PERSPECTIVE, ...)`) und als Textur auflegen; oder per *UV Project* von der
  passenden `PhotoCam` projizieren und in eine eigene Textur backen. Nie ein ganzes Objektfoto über
  fremde Geometrie ziehen; gebackene Schatten und Glanzlichter aus Ausschnitten entfernen.

## 6. Licht und Rendern

- Leuchten dorthin, wo sie wirklich sind: Positionen aus `lights_from_photos.py`, dann
  `ns['add_ceiling_lights']([(x, z, y), ...], kind='SPOT', watts=30, kelvin=3000)` (Raumkoordinaten).
  Leuchtmittel als Emissions-Material mit sichtbarer Form, Lampenschirme mit Transmission/Translucent.
  Farbtemperatur passend (2700–4000 K), optional IES-Profile.
- Tageslicht: HDRI oder Sky-Texture mit Sonne passend zur Fensterrichtung; in Cycles Area-Lights mit
  **Portal** in jede Fensteröffnung (weniger Rauschen bei Innenräumen).
- Belichtung über *Film → Exposure*/*Color Management Exposure*, nicht über absurde Lichtwerte. AgX, Look *None*
  oder *Medium High Contrast*. Handyfotos haben pro Bild Auto-Belichtung: Helligkeit nur über mehrere
  Fotos hinweg beurteilen.
- Finale Renders: Cycles 512–2048 Samples + Denoiser, Brennweite/FOV der PhotoCam, kaum Tiefenschärfe
  (Handykameras haben fast keine), leichte Vignette/Glare im Compositor nur wenn das Foto sie zeigt.

## 7. Vergleichsschleife

```python
cmp = {}; exec(open(B + '/blender_compare.py').read(), cmp)
cmp['compare']([0, 13, 26], out='work/compare', height=720, samples=64)   # schnell: engine='eevee'
cmp['compare']([], out='work/compare', ortho=('top', 'n', 'e'))            # Grundriss/Wandansichten
```

Pro Index entsteht `compare_NNNN.png` = **Foto | Render | 50-%-Überblendung**. Das Skript bewertet
nichts. Schau dir die Bögen an, nenne konkrete Abweichungen (Silhouette, Position, Kantenprofil,
Materialmaßstab, Glanz, Lichtrichtung, Schattenweichheit), behebe die größte, wiederhole. Nicht
zuschneiden: leere Bereiche sind Evidenz. Repräsentative Fotos wählen (jede Wand, jedes Hauptobjekt,
Nah und Fern). Ein fehlerfrei laufendes Skript beweist keine visuelle Genauigkeit. Fertig ist ein
Bereich erst, wenn im direkten Vergleich keine nennenswerte Abweichung mehr sichtbar ist.

## 8. Große Räume und Detailpass

- Raum in Bereiche teilen (Einbauschrank-Wand, Schreibtisch, Sofa-Ecke, Wände+Licht). Jeder Bereich
  bekommt eine eigene `.blend` (`work/parts/<bereich>.blend`), die die Haupt-Datei per **Link**
  einbindet. So können parallele Worker mit der CLI arbeiten, ohne sich zu überschreiben.
- Gemeinsames `BRIEF.md` zuerst: Koordinaten, Wandtabelle (Index, a, b, Normale), Unterzüge,
  Referenzdateien, Render-Befehle, Regeln (nur eigene Datei, Fotovergleiche, klares Abbruchkriterium,
  Abschlussbericht). Vorlage: `assets/BRIEF.example.md` im Original. Worker melden Probleme an gemeinsamen
  Teilen (Wandsprünge, Türen), statt sie selbst zu ändern.
- Detailpass pro Objekt: alle brauchbaren Fotowinkel prüfen, spezifische Silhouette, Schichtaufbau,
  Kantenprofile, Falten und Nähte, Beschläge, markante Accessoires. Primitive sind Bauteile, nicht das
  Endergebnis. Echte Produktmaße nachschlagen.

## 9. Checkliste "wie echt"

1. Maße stimmen im Overlay (Foto über Kamera) auf wenige Zentimeter.
2. Keine scharfen 90°-Kanten ohne Bevel. 3. Texturen im richtigen Maßstab, keine sichtbare Kachelung.
4. Roughness variiert, nichts ist perfekt sauber. 5. Licht kommt von den echten Quellen in der echten Farbtemperatur.
6. Weiche Kontaktschatten (Cycles, genug Bounces), keine Lichtlecks an Ecken.
7. Stoffe hängen und knautschen (Cloth). 8. Kleinkram und Gebrauchsspuren vorhanden.
9. Glas, Metall, Kunststoff, Holz, Stoff sind im Render klar unterscheidbar.
10. Die Vergleichsbögen aus Schritt 7 für alle repräsentativen Fotos sind abgearbeitet.

## 10. Stolperfallen

- Y-oben vs. Z-oben: jeder Wert aus den Original-Skripten muss durch `room -> Blender` (x, −z, y).
- Fotos nie doppelt drehen; `PhotoCam`-Index = Dateiname aus `prepare_photos.py`, nicht der Original-Dateiname.
- Boolean-Probleme bei koplanaren Flächen: Cutter ragen bewusst 5 cm über die Wand hinaus; das beibehalten.
- Vor Bevel/Cloth Skalierung anwenden (Strg+A). Normalen prüfen (Face Orientation Overlay).
- Fireflies: Indirect Clamp, Caustics aus, Portale an Fenstern. Schwarze Ecken = zu wenig Bounces.
- Lichtlecks: Wände haben Dicke, Boden/Decke Solidify; neue Bauteile ebenfalls mit Dicke bauen.
- `SCAN *`-Collections werden beim erneuten Build geleert: nie dort hineinmodellieren.
- Asset-Namen lügen: Texturen erst als Kontaktbogen ansehen.

## 11. Abgabe

- `.blend` speichern, Texturen packen (*File → External Data → Pack Resources*) oder relative Pfade.
- Renders aus den wichtigsten `PhotoCam`s in Endqualität plus die Vergleichsbögen beilegen.
- Kurz berichten, was **gemessen** (Scan), **modelliert** (aus Fotos) und **angenähert** ist.
- Optional Export als GLB/USD für andere Programme (Booleans und Modifier vorher anwenden).

## Anhang A: `room_to_blender.py`

```python
"""Build a measured Blender baseline from a converted room.json (bundle_to_room.py).

Room frame (room.json): meters, +Y up, floor at y = 0.  Blender: +Z up.
Mapping used everywhere: room (x, y, z) -> Blender (x, -z, y).  A room "north" wall
(-z) therefore lies at Blender +Y, and furniture fronts face Blender local -Y
(Blender's own front-view convention).

Run inside Blender, either
  CLI:     blender -b [file.blend] -P room_to_blender.py -- room.json [--photos DIR]
               [--ref scan_room.ply] [--ref-frame room|session] [--thickness 0.12]
               [--ceiling 2.45] [--parts shell,blockout,cameras,reference,ortho,render]
               [--save out.blend]
  console/MCP:  g = {}; exec(open(path).read(), g); g['build']('room.json', photos_dir=..., ref=...)

The script owns only collections whose names start with "SCAN " and rebuilds just the
parts you ask for. Put hand-modeled work in "ROOM ..." collections; it is never touched.
"""
import json
import math
import os
import sys

try:
    import bpy
    import bmesh
    from mathutils import Matrix, Vector
except ImportError:  # pure-geometry helpers stay testable outside Blender
    bpy = None

# ---------------------------------------------------------------- pure geometry ---

def to_b(p):
    """room point/direction -> Blender tuple"""
    return (p[0], -p[2], p[1])


def inside(poly, x, z):
    if not poly:
        return False
    hit = False
    for i in range(len(poly)):
        (x1, z1), (x2, z2) = poly[i], poly[(i + 1) % len(poly)]
        if (z1 > z) != (z2 > z) and x < x1 + (z - z1) * (x2 - x1) / (z2 - z1):
            hit = not hit
    return hit


def wall_ext(wall, poly, ext=0.15):
    """Overlap past each end so corners close; 0 at outside corners (probe lands inside the floor)."""
    o, u, n, L = wall['origin'], wall['u'], wall['n'], wall['length']
    out = []
    for t, s in ((0.0, -1.0), (L, 1.0)):
        px = o[0] + u[0] * (t + s * 0.05) + n[0] * 0.02
        pz = o[2] + u[2] * (t + s * 0.05) + n[2] * 0.02
        out.append(0.0 if inside(poly, px, pz) else ext)
    return out


def box_from_frame(o, u, n, umin, umax, nmin, nmax, vmin, vmax):
    """8 room-space corners of the box spanned along u, n (horizontal) and y (up)."""
    pts = []
    for v in (vmin, vmax):
        for a in (umin, umax):
            for b in (nmin, nmax):
                pts.append([o[0] + u[0] * a + n[0] * b, v, o[2] + u[2] * a + n[2] * b])
    return pts


def wall_box(wall, thickness, ext):
    # interior face at n = 0, slab grows outward (-n)
    return box_from_frame(wall['origin'], wall['u'], wall['n'], -ext[0], wall['length'] + ext[1],
                          -thickness, 0.0, 0.0, wall['height'])


def cutter_box(wall, op, thickness, margin=0.05):
    v0 = -margin if op['v0'] <= 0.001 else op['v0']
    return box_from_frame(wall['origin'], wall['u'], wall['n'], op['u0'], op['u1'],
                          -thickness - margin, margin, v0, op['v1'])


def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def norm(a):
    l = math.sqrt(sum(c * c for c in a)) or 1.0
    return [c / l for c in a]


def camera_basis(forward, up):
    """Blender-space camera rotation columns (right, up, back) for a room-space photo pose."""
    f, u = norm(list(to_b(forward))), list(to_b(up))
    r = norm(cross(f, u))
    u = norm(cross(r, f))
    return r, u, [-c for c in f]


def floor_outline(room):
    if room.get('polygon'):
        return [list(p) for p in room['polygon']]
    xs = [p for w in room['walls'] for p in (w['a'][0], w['b'][0])]
    zs = [p for w in room['walls'] for p in (w['a'][1], w['b'][1])]
    return [[min(xs), max(zs)], [max(xs), max(zs)], [max(xs), min(zs)], [min(xs), min(zs)]]


# ---------------------------------------------------------------- Blender side ---

Y2Z = None
if bpy:
    Y2Z = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def _col(name, parent=None):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


def _clear(col):
    store = {'MESH': bpy.data.meshes, 'CAMERA': bpy.data.cameras, 'LIGHT': bpy.data.lights}
    for o in list(col.all_objects):
        data, kind = o.data, o.type
        bpy.data.objects.remove(o, do_unlink=True)
        if data is not None and data.users == 0 and kind in store:
            store[kind].remove(data)


def _mat(name, color, rough=0.6, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = (*color, 1)
        b.inputs['Roughness'].default_value = rough
        if alpha < 1:
            b.inputs['Alpha'].default_value = alpha
            if hasattr(m, 'surface_render_method'):
                m.surface_render_method = 'BLENDED'
            else:
                m.blend_method = 'BLEND'
        m.diffuse_color = (*color, alpha)
    return m


def _box_obj(name, corners_room, col, mat=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(to_b(p)) for p in corners_room]
    # corner index = v*4 + a*2 + b  (v: y, a: u, b: n)
    for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def _poly_obj(name, outline, y, col, mat, up=True, thick=0.05):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(to_b([x, y, z])) for x, z in outline])
    bm.normal_update()
    if (f.normal.z > 0) != up:
        f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    me.materials.append(mat)
    s = ob.modifiers.new('Slab', 'SOLIDIFY')  # thickness behind the visible face: no light leaks
    s.thickness, s.offset = thick, -1
    return ob


def build_shell(room, root, thickness=0.12, ceiling=None):
    shell, cut = _col('SCAN Shell', root), _col('SCAN Cutters', root)
    _clear(shell), _clear(cut)
    wall_m = _mat('Wall', (0.8, 0.8, 0.78), 0.85)
    trim_m = _mat('Trim', (0.85, 0.85, 0.82), 0.5)
    glass_m = _mat('Glass_placeholder', (0.9, 0.95, 1.0), 0.02, 0.15)
    poly = room.get('polygon')
    for w in room['walls']:
        ext = wall_ext(w, poly)
        ob = _box_obj(f"Wall_{w['index']:02d}", wall_box(w, thickness, ext), shell, wall_m)
        ob['wall_index'], ob['u'], ob['n'] = w['index'], w['u'], w['n']
        for k, op in enumerate(w['openings']):
            c = _box_obj(f"Cut_{w['index']:02d}_{k}_{op['kind']}", cutter_box(w, op, thickness), cut, trim_m)
            c.display_type, c.hide_render = 'WIRE', True
            mod = ob.modifiers.new(c.name, 'BOOLEAN')
            mod.operation, mod.object, mod.solver = 'DIFFERENCE', c, 'EXACT'
            if hasattr(mod, 'material_mode'):
                mod.material_mode = 'TRANSFER'  # reveals/jambs get the Trim material
            if op['kind'] == 'window':
                mid = (op['u0'] + op['u1']) / 2
                g = _box_obj(f"Glass_{w['index']:02d}_{k}", box_from_frame(
                    w['origin'], w['u'], w['n'], op['u0'], op['u1'], -thickness / 2 - 0.003,
                    -thickness / 2 + 0.003, op['v0'], op['v1']), shell, glass_m)
                g['opening'] = {'wall': w['index'], 'u': mid}
    outline = floor_outline(room)
    H = ceiling or max(w['height'] for w in room['walls'])
    _poly_obj('Floor', outline, 0.0, shell, _mat('Floor', (0.45, 0.35, 0.25), 0.5), up=True)
    _poly_obj('Ceiling', outline, H, shell, _mat('Ceiling', (0.9, 0.9, 0.88), 0.9), up=False)
    return H


def build_blockout(room, root):
    col = _col('SCAN Blockout', root)
    _clear(col)
    m = _mat('Blockout', (1.0, 0.55, 0.15), 0.8, 0.35)
    for i, o in enumerate(room['objects']):
        w, h, d = o['size']
        me = bpy.data.meshes.new(o['category'])
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(f"{o['category']}_{i:02d}", me)
        col.objects.link(ob)
        me.materials.append(m)
        ob.location = to_b(o['center'])
        ob.rotation_euler = (0, 0, o['rotY'])  # local -Y = front
        ob['category'], ob['size_whd'] = o['category'], o['size']
        ob.show_wire = True


def build_cameras(room, root, photos_dir=None, overlay_alpha=0.5):
    col = _col('SCAN Cameras', root)
    _clear(col)
    for i, p in enumerate(room['photos']):
        cam = bpy.data.cameras.new(f'Photo_{i:04d}')
        cam.sensor_fit = 'VERTICAL'
        cam.angle_y = math.radians(p['fovY'])
        cam.clip_start = 0.05
        ob = bpy.data.objects.new(f'PhotoCam_{i:04d}', cam)
        col.objects.link(ob)
        r, u, b = camera_basis(p['forward'], p['up'])
        M = Matrix((r, u, b)).transposed().to_4x4()
        M.translation = to_b(p['position'])
        ob.matrix_world = M
        ob['photo_index'], ob['aspect'], ob['source_file'] = i, p['aspect'], p['file']
        if p.get('blurPixels') is not None:
            ob['blur_pixels'] = p['blurPixels']
        ob.hide_render = True
        if photos_dir:
            f = os.path.join(photos_dir, f'{i:04d}.jpg')
            if os.path.exists(f):
                ob['photo'] = os.path.abspath(f)
                bg = cam.background_images.new()
                bg.image = bpy.data.images.load(ob['photo'], check_existing=True)
                bg.alpha, bg.display_depth, bg.frame_method = overlay_alpha, 'FRONT', 'FIT'
                cam.show_background_images = True


def build_ortho(room, root, H):
    col = _col('SCAN Ortho', root)
    _clear(col)
    out = floor_outline(room)
    xs, zs = [p[0] for p in out], [p[1] for p in out]
    W, D = max(xs) - min(xs), max(zs) - min(zs)
    cx, cz = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2
    views = {  # name: (room position, forward, up, ortho width, aspect w/h)
        'top': ([cx, H + 5, cz], [0, -1, 0], [0, 0, -1], W + 0.5, (W + 0.5) / (D + 0.5)),
        'n': ([cx, H / 2, cz + D / 2 + 5], [0, 0, -1], [0, 1, 0], W + 0.5, (W + 0.5) / (H + 0.2)),
        's': ([cx, H / 2, cz - D / 2 - 5], [0, 0, 1], [0, 1, 0], W + 0.5, (W + 0.5) / (H + 0.2)),
        'e': ([cx - W / 2 - 5, H / 2, cz], [1, 0, 0], [0, 1, 0], D + 0.5, (D + 0.5) / (H + 0.2)),
        'w': ([cx + W / 2 + 5, H / 2, cz], [-1, 0, 0], [0, 1, 0], D + 0.5, (D + 0.5) / (H + 0.2)),
    }
    # n/s/e/w look AT that wall from outside the opposite side; hide the near wall when rendering
    for name, (pos, fwd, up, width, aspect) in views.items():
        cam = bpy.data.cameras.new(f'Ortho_{name}')
        cam.type, cam.sensor_fit = 'ORTHO', 'HORIZONTAL'
        cam.ortho_scale, cam.clip_end = width, 100
        ob = bpy.data.objects.new(f'Ortho_{name}', cam)
        col.objects.link(ob)
        r, u, b = camera_basis(fwd, up)
        M = Matrix((r, u, b)).transposed().to_4x4()
        M.translation = to_b(pos)
        ob.matrix_world = M
        ob['aspect'], ob.hide_render = aspect, True


def build_reference(room, root, ref, ref_frame='room'):
    col = _col('SCAN Reference', root)
    _clear(col)
    before = set(bpy.data.objects)
    ext = os.path.splitext(ref)[1].lower()
    if ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=ref)  # importer converts Y-up -> Z-up itself
        M = Matrix.Identity(4)
    else:
        if hasattr(bpy.ops.wm, 'ply_import'):
            bpy.ops.wm.ply_import(filepath=ref, forward_axis='Y', up_axis='Z')  # raw coordinates
        else:
            bpy.ops.import_mesh.ply(filepath=ref)
        M = Y2Z.copy()
    if ref_frame == 'session':
        t = room['transform']['worldToRoom']
        W2R = Matrix([[t[c * 4 + r] for c in range(4)] for r in range(4)])
        M = Y2Z @ W2R if ext not in ('.glb', '.gltf') else Y2Z @ W2R @ Y2Z.inverted()
    vc = bpy.data.materials.get('ScanVertexColor')
    if vc is None:
        vc = bpy.data.materials.new('ScanVertexColor')
        vc.use_nodes = True
        nt = vc.node_tree
        attr = nt.nodes.new('ShaderNodeVertexColor')
        em = nt.nodes.new('ShaderNodeEmission')  # photographed color, unlit
        nt.links.new(attr.outputs['Color'], em.inputs['Color'])
        nt.links.new(em.outputs['Emission'], nt.nodes['Material Output'].inputs['Surface'])
    for o in set(bpy.data.objects) - before:
        for c in o.users_collection:
            c.objects.unlink(o)
        col.objects.link(o)
        if o.parent is None:
            o.matrix_world = M @ o.matrix_world
        if o.type == 'MESH' and ext == '.ply':
            o.data.materials.clear()
            o.data.materials.append(vc)
        o.hide_render = True
        o.hide_select = True
    return col


def setup_render(engine='CYCLES', samples=256):
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = 'METRIC', 1.0
    sc.render.engine = engine
    if engine == 'CYCLES':
        cy = sc.cycles
        cy.samples, cy.use_denoising = samples, True
        cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces = 12, 6, 6
        cy.transmission_bounces, cy.transparent_max_bounces = 12, 16
        cy.sample_clamp_indirect = 10.0
        cy.caustics_reflective = cy.caustics_refractive = False
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            for t in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):
                try:
                    prefs.compute_device_type = t
                    prefs.get_devices()
                    if any(d.type == t for d in prefs.devices):
                        for d in prefs.devices:
                            d.use = True
                        cy.device = 'GPU'
                        break
                except TypeError:
                    continue
        except KeyError:
            pass
    vs = sc.view_settings
    items = [i.identifier for i in vs.bl_rna.properties['view_transform'].enum_items]
    vs.view_transform = 'AgX' if 'AgX' in items else 'Filmic'
    vs.look = 'None'
    w = sc.world or bpy.data.worlds.new('World')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    if not any(n.type == 'TEX_SKY' for n in nt.nodes):
        sky = nt.nodes.new('ShaderNodeTexSky')  # daylight through windows; swap for an HDRI later
        bg = nt.nodes.get('Background')
        nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
        bg.inputs['Strength'].default_value = 0.3


def add_ceiling_lights(points, kind='SPOT', watts=30.0, kelvin=3000, size=0.08, name='Downlight'):
    """points: [(x, z, y_ceiling), ...] in room coordinates (lights_from_photos.py output)."""
    root = bpy.data.collections.get('SCAN Lights') or _col('SCAN Lights')
    for i, (x, z, y) in enumerate(points):
        ld = bpy.data.lights.new(f'{name}_{i:02d}', kind)
        ld.energy = watts
        ld.color = kelvin_rgb(kelvin)
        if kind == 'SPOT':
            ld.spot_size, ld.spot_blend, ld.shadow_soft_size = math.radians(100), 0.9, size
        elif kind == 'AREA':
            ld.size = size
        ob = bpy.data.objects.new(f'{name}_{i:02d}', ld)
        root.objects.link(ob)
        ob.location = to_b([x, y - 0.01, z])  # lights point down (-Z) by default


def kelvin_rgb(k):
    """Approximate blackbody color (Tanner Helland), linear-ish, good enough for a light tint."""
    t = k / 100.0
    r = 1.0 if t <= 66 else min(1, max(0, 1.292936 * (t - 60) ** -0.1332047))
    g = (0.3900816 * math.log(t) - 0.6318414) if t <= 66 else 1.1298909 * (t - 60) ** -0.0755148
    b = 1.0 if t >= 66 else (0 if t <= 19 else 0.5432068 * math.log(t - 10) - 1.1962541)
    return tuple(min(1, max(0, c)) ** 2.2 for c in (r, g, b))


def build(room_json, photos_dir=None, ref=None, ref_frame='room', thickness=0.12, ceiling=None,
          parts=('shell', 'blockout', 'cameras', 'reference', 'ortho', 'render'), save=None):
    room = json.load(open(room_json))
    root = _col(f"SCAN {os.path.splitext(os.path.basename(room_json))[0]}")
    H = ceiling or max(w['height'] for w in room['walls'])
    if 'shell' in parts:
        H = build_shell(room, root, thickness, ceiling)
    if 'blockout' in parts:
        build_blockout(room, root)
    if 'cameras' in parts:
        build_cameras(room, root, photos_dir)
    if 'ortho' in parts:
        build_ortho(room, root, H)
    if 'reference' in parts and ref:
        build_reference(room, root, ref, ref_frame)
    if 'render' in parts:
        setup_render()
    if save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(save))
    print(f"built {room_json}: {len(room['walls'])} walls, {len(room['objects'])} objects, "
          f"{len(room['photos'])} photo cameras, ceiling {H:.2f} m")


def _cli():
    import argparse
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('room')
    ap.add_argument('--photos')
    ap.add_argument('--ref')
    ap.add_argument('--ref-frame', default='room', choices=('room', 'session'))
    ap.add_argument('--thickness', type=float, default=0.12)
    ap.add_argument('--ceiling', type=float)
    ap.add_argument('--parts', default='shell,blockout,cameras,reference,ortho,render')
    ap.add_argument('--save')
    a = ap.parse_args(argv)
    build(a.room, a.photos, a.ref, a.ref_frame, a.thickness, a.ceiling, tuple(a.parts.split(',')), a.save)


if bpy and __name__ == '__main__' and '--' in sys.argv:
    _cli()
```

## Anhang B: `blender_compare.py`

```python
"""Matched-camera comparisons in Blender: render the model from photo cameras built by
room_to_blender.py and stitch  [photo | render | 50 % blend]  per index.

  CLI:  blender -b room.blend -P blender_compare.py -- 0 13 26 [--out compare/]
            [--height 720] [--samples 64] [--engine cycles|eevee] [--hide "SCAN Blockout,SCAN Reference"]
            [--ortho top,n]
  MCP:  g = {}; exec(open(path).read(), g); g['compare']([0, 13, 26], out='compare')

It only captures and stitches; it does not judge similarity. Look at the sheets, list concrete
discrepancies, fix the largest, repeat. No cropping: empty regions are evidence.
Phone photos use per-shot auto exposure; judge shape, placement, material and light
direction first, and absolute brightness only across several photos.
"""
import os
import sys

import bpy
import numpy as np


def _engine(name):
    items = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    if name == 'eevee':
        return next(e for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE') if e in items)
    return 'CYCLES'


def _pixels(img, w, h):
    if (img.size[0], img.size[1]) != (w, h):
        img.scale(w, h)
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def _save(arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    img.pixels.foreach_set(np.ascontiguousarray(arr, dtype=np.float32).ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()
    bpy.data.images.remove(img)


def _render(cam, path, height, aspect):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_y = height
    sc.render.resolution_x = max(1, round(height * aspect))
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return sc.render.resolution_x, sc.render.resolution_y


def compare(indices, out='compare', height=720, samples=64, engine='cycles',
            hide=('SCAN Blockout', 'SCAN Reference', 'SCAN Cutters'), ortho=()):
    sc = bpy.context.scene
    os.makedirs(out, exist_ok=True)
    sc.render.engine = _engine(engine)
    old_samples = sc.cycles.samples if sc.render.engine == 'CYCLES' else None
    if old_samples is not None:
        sc.cycles.samples = samples
    hidden = []
    for name in hide:
        c = bpy.data.collections.get(name)
        if c and not c.hide_render:
            c.hide_render = True
            hidden.append(c)
    made = []
    try:
        for i in indices:
            cam = bpy.data.objects.get(f'PhotoCam_{int(i):04d}')
            if cam is None:
                print(f'no PhotoCam_{int(i):04d}')
                continue
            rpath = os.path.abspath(os.path.join(out, f'render_{int(i):04d}.png'))
            w, h = _render(cam, rpath, height, cam['aspect'])
            if 'photo' not in cam:
                made.append(rpath)
                continue
            photo = bpy.data.images.load(cam['photo'])
            photo_copy = photo.copy()
            render = bpy.data.images.load(rpath)
            P, R = _pixels(photo_copy, w, h), _pixels(render, w, h)
            sheet = np.concatenate([P, R, 0.5 * P + 0.5 * R], axis=1)
            sheet[..., 3] = 1
            spath = os.path.abspath(os.path.join(out, f'compare_{int(i):04d}.png'))
            _save(sheet, spath)
            for im in (photo_copy, render):
                bpy.data.images.remove(im)
            if photo.users == 0:
                bpy.data.images.remove(photo)
            made.append(spath)
        for v in ortho:
            cam = bpy.data.objects.get(f'Ortho_{v}')
            if cam is None:
                continue
            # top view: hide the ceiling; elevations: hide walls between camera and room
            # (their interior normal points away from the camera)
            back = cam.matrix_world.to_3x3().col[2]  # camera looks along -back
            blockers = [o for o in bpy.data.objects if not o.hide_render and (
                (v == 'top' and o.name.startswith('Ceiling')) or
                (v != 'top' and 'n' in o.keys() and o.name.startswith('Wall_') and
                 (o["n"][0] * back.x - o["n"][2] * back.y + o["n"][1] * back.z) < -0.5))]
            for o in blockers:
                o.hide_render = True
            try:
                p = os.path.abspath(os.path.join(out, f'ortho_{v}.png'))
                _render(cam, p, height, cam['aspect'])
                made.append(p)
            finally:
                for o in blockers:
                    o.hide_render = False
    finally:
        for c in hidden:
            c.hide_render = False
        if old_samples is not None:
            sc.cycles.samples = old_samples
    print('\n'.join(made))
    return made


def _cli():
    import argparse
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('indices', nargs='*', type=int)
    ap.add_argument('--out', default='compare')
    ap.add_argument('--height', type=int, default=720)
    ap.add_argument('--samples', type=int, default=64)
    ap.add_argument('--engine', default='cycles', choices=('cycles', 'eevee'))
    ap.add_argument('--hide', default='SCAN Blockout,SCAN Reference,SCAN Cutters')
    ap.add_argument('--ortho', default='')
    a = ap.parse_args(argv)
    compare(a.indices, a.out, a.height, a.samples, a.engine,
            tuple(s for s in a.hide.split(',') if s), tuple(s for s in a.ortho.split(',') if s))


if __name__ == '__main__' and '--' in sys.argv:
    _cli()
```
