import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import khaaos_mascot_pipeline as pipe


class TestValidation(unittest.TestCase):
    def test_ok_shepherd(self):
        names = ["base_body", "attach_strap_leather_guild", "teeth_upper",
                 "socket_chest"]
        self.assertEqual(pipe.validate_names("shepherd", names), [])

    def test_bad_prefix_fails(self):
        self.assertTrue(pipe.validate_names("shepherd", ["body"]))

    def test_missing_base_fails(self):
        self.assertTrue(pipe.validate_names("gorilla", ["attach_x"]))

    def test_eagle_humanoid_arm_forbidden(self):
        names = ["base_body", "attach_arm_left", "claws_left"]
        errors = pipe.validate_names("eagle", names)
        self.assertTrue(any("humanoide" in e for e in errors))

    def test_eagle_wings_ok(self):
        names = ["base_body", "attach_wing_armor", "beak_upper",
                 "claws_left", "claws_right"]
        # 'wing_armor' contem 'arm' -> deve falhar ate renomear p/ wingplate
        self.assertTrue(pipe.validate_names("eagle", names))
        names[1] = "attach_wingplate"
        self.assertEqual(pipe.validate_names("eagle", names), [])

    def test_budget_g100(self):
        self.assertEqual(pipe.validate_budget("gorilla", 22000), [])
        self.assertTrue(pipe.validate_budget("gorilla", 45000))
        self.assertTrue(pipe.validate_budget("shepherd", 9000, "lod1"))

    def test_animations_required(self):
        self.assertTrue(pipe.validate_animations("eagle", ["Idle"]))
        full = pipe.CONFIG["eagle"]["animations"]
        self.assertEqual(pipe.validate_animations("eagle", full), [])

    def test_cli_defaults_gated(self):
        args = pipe.parse_args(["--blend", "x.blend", "--mascot",
                                "shepherd", "--out", "out"])
        self.assertFalse(args.draco)
        self.assertFalse(args.ue5)
        self.assertEqual(args.ground_offset, 0.0)


if __name__ == "__main__":
    unittest.main()
