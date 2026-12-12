# ROSInfer paper reading

Read all 13 pages and 917 physical newline-delimited layout lines through references 1–83. Reference block 801–850 re-read after a small output truncation. Captions and extracted examples were read; no rendered-figure audit yet.

The paper defines architecturally relevant behavior as causes of intercomponent messages. It models Boolean/int/enum/float/string state variables, message/periodic/component-event triggers, outputs and pre/post transitions. Unknown values are explicit top elements. Message contents are not modeled. Constant-time sleeps give only an upper frequency bound; filling-time rates give target rates, not actual measured execution frequency.

Five-stage Clang/ROS analysis: API calls; reactive/periodic patterns; scope+usage state-variable heuristics; transitions via conjoined path conditions; initial values via declarations/entry constructors and constant folding. Source/current tool setup uses Docker/ROS. No end-to-end rerun has occurred here.

Evaluation: 550 distinct components,16Clangcrashes excluded,534remaining.155manualmodels created;149 compared. Separate recovery, recall and precision must not be collapsed into one accuracy. Trigger recovery86.8% over638publishcalls differs from recall. Precision/recall categories and unknowns retain denominators. Personalpage abstract532 differs from finalPDF534; finalPDF is authoritative for its own evaluation.

Knownunknowns leave explicit gaps such as rates, initialvalues and assignments; unknownunknowns are missed behaviors. Partialmodels do not certify absenceofbugs. Groundtruthmanualauthors model agreement86% on21overlap, not independent external validation. Original findings: three documentedAutowaremissing-required-input bugs; no independent freshconfirmation yet. Originaltest protocol/metrics/models must be inspected from replication package before extension.

Candidate extension: uncertainty-aware composition/reachability and source-bound bootstrap witness generation on released models, if formats/semantics permit. Must distinguish possible behavior under some completions from guaranteed behavior across all completions. Exactenumeration or other strongcontrol required. Do not relabel originalunknowns asfalse or claimnewrealrobotbug findings. No local experiment has been frozen or scored yet.

Recruiting: current UCLAassistantteachingprofessor; personalpage explicitlynotacceptingPhDstudents. Masters/projectavailabilityunknown. No outreach.
