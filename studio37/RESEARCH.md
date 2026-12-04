# Capsicum Academy research runtime bridge — 3.7
The website executes original browser-side mathematical examples, not the upstream scientific packages. No official AquaCrop, GreenLight, HydroBuddy or PlantCV source code or model parameters are bundled. Use this checklist to run actual upstream research on a separate local computer; do not deploy unreviewed dependencies or a paid compute service. Review upstream licenses, dependency/security requirements, exact release and commit first. Never use Heading380 infrastructure.
## FAO AquaCrop
Upstream: https://github.com/un-fao/fao-AquaCrop
FAO documentation: https://www.fao.org/aquacrop/overview/input-requirements/
Tutorials: https://www.fao.org/aquacrop/knowledge-resources/tutorials/en
The official 7.3 source is Python. Use the official release-specific installation instructions and sample project before creating a local crop. Record the version/commit and input/output checksums. Obtain daily weather (including reference ET), local measured soil properties, initial water, crop parameters and management. Confirm whether the particular protected capsicum system can be represented. Calibrate and validate against independent local observations; do not report model output as a guaranteed yield.
## GreenLight
Upstream: https://github.com/davkat1/GreenLight
Upstream example: https://github.com/davkat1/GreenLight/blob/main/scripts/greenlight_example.py
License at review: BSD-3-Clause-Clear; verify exact version. The upstream quick-start uses pip install greenlight and python -m greenlight.main; use a separate virtual environment, pin a reviewed version rather than blindly installing latest, and follow the upstream version-specific documentation. The current Python release is distinct from discontinued MATLAB releases. Run the official example and inspect the weather input provenance, including any fallback data. An example using Dutch weather or tomato settings is not a Kanpur capsicum model. Provide measured internal climate, geometry, material properties, local weather, control and crop parameters for calibration/validation.
## HydroBuddy
https://github.com/danielfppps/hydrobuddy
Review the exact GPL license and official release for local installation. Use lab water ion analysis and declared elemental nutrient compositions; compare mass balance to the website's independent one-ion calculation. Do not use the software without qualified formulation and compatibility review. No automatic chemical application.
## PlantCV
https://github.com/danforthcenter/plantcv
https://docs.plantcv.org/en/stable/analysis_approach/
Install a reviewed pinned release locally using its documentation; apply threshold/segmentation on standardized, rights-cleared images with controlled illumination and background. Test against manually annotated masks. Pixel fraction is not diagnostic certainty, disease severity, or physical area without calibration. Keep images local and do not train a classifier on an unverified or unlicensed dataset.
## Result interchange
Use Model bridge to export a research manifest; it is not native engine input. Keep original engine results, version, environment, data, variable name, units and matched observation IDs. Align predictions with measurements by timestamp/plot and unit. After alignment export a CSV with two columns named observed,predicted, numeric values only. Import it into the Model bridge. Compare bias (predicted minus observed), MAE, RMSE and NSE. Separate calibration and independent validation. An acceptable fit threshold must be established for each purpose. No input files or datasets from unrelated projects may be reused.
## Release limitation
None of these upstream Python engines has been installed or run in this deployment. A separately validated runtime, input adapter, execution limits and result provenance are necessary before automatic online model execution. Leaflet map tiles were not added: the native SVG planning canvas uses local metric coordinates and optional geographic coordinate import/export to avoid tile costs and third-party scripts. The result is a planning diagram, not a certified survey.
