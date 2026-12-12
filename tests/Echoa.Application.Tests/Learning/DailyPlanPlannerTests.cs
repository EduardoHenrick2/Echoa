using Echoa.Application.Activities;
using Echoa.Application.Learning;
using Echoa.Domain.Learning;

namespace Echoa.Application.Tests.Learning;

public sealed class DailyPlanPlannerTests
{
    private readonly DailyPlanPlanner _planner = new(new LearningActivityCatalog());

    [Fact]
    public void Create_returns_balanced_unique_activities_with_first_item_available_at_api_boundary()
    {
        var plan = _planner.Create("en", [], []);

        Assert.Equal(6, plan.Count);
        Assert.Equal(6, plan.Select(item => item.ActivityCode).Distinct().Count());
        Assert.Equal(6, plan.Select(item => item.Skill).Distinct().Count());
        Assert.All(plan, item => Assert.InRange(item.DurationMinutes, 1, 240));
    }

    [Fact]
    public void Create_prioritizes_the_weakest_scored_skill_and_reserves_the_last_slot_for_speaking()
    {
        var estimates = new[]
        {
            SkillEstimate.Create(Guid.NewGuid(), "en", LearningSkill.Speaking, 1m, 0.9m, "test-v1", DateTimeOffset.UtcNow),
            SkillEstimate.Create(Guid.NewGuid(), "en", LearningSkill.Reading, 4m, 0.5m, "test-v1", DateTimeOffset.UtcNow),
            SkillEstimate.Create(Guid.NewGuid(), "en", LearningSkill.Writing, 3m, 0.5m, "test-v1", DateTimeOffset.UtcNow)
        };

        var plan = _planner.Create("en", estimates, []);

        Assert.Equal(LearningSkill.Writing, plan[0].Skill);
        Assert.Equal(LearningSkill.Speaking, plan[^1].Skill);
    }

    [Theory]
    [InlineData(5, 1)]
    [InlineData(30, 3)]
    [InlineData(55, 5)]
    [InlineData(60, 6)]
    [InlineData(240, 6)]
    public void Create_matches_the_selected_daily_minutes_target(int target, int expectedActivities)
    {
        var plan = _planner.Create("en", [], [], target);

        Assert.Equal(expectedActivities, plan.Count);
        Assert.Equal(target, plan.Sum(item => item.DurationMinutes));
        Assert.All(plan, item => Assert.InRange(item.DurationMinutes, 1, 240));
    }

    [Theory]
    [InlineData(4)]
    [InlineData(241)]
    public void Create_rejects_daily_targets_outside_supported_ranges(int target)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => _planner.Create("en", [], [], target));
    }

    [Fact]
    public void Create_prefers_unseen_versions_then_least_recently_completed_versions()
    {
        var now = DateTimeOffset.UtcNow;
        var history = new CompletedPlanActivity[]
        {
            new("listening-coffee-01", "v1", now.AddDays(-4)),
            new("listening-coffee-01", "v1", now.AddDays(-1)),
            new("listening-station-01", "v1", now.AddDays(-3)),
            new("listening-workshop-01", "v0", now)
        };

        var fresh = _planner.Create("en", [], history).Single(item => item.Skill == LearningSkill.Listening);
        Assert.Equal("listening-workshop-01", fresh.ActivityCode);

        var rotated = _planner.Create("en", [], [.. history,
                new("listening-workshop-01", "v1", now.AddDays(-2)),
                new("listening-library-01", "v1", now.AddDays(-1))])
            .Single(item => item.Skill == LearningSkill.Listening);
        Assert.Equal("listening-station-01", rotated.ActivityCode);

        var expanded = _planner.Create("en", [], [.. history,
            new("listening-workshop-01", "v1", now.AddDays(-2)),
            new("listening-library-01", "v1", now.AddDays(-4))])
            .Single(item => item.Skill == LearningSkill.Listening);
        Assert.Equal("listening-library-01", expanded.ActivityCode);
    }

    [Fact]
    public void Short_plan_prioritizes_a_skill_with_less_evidence()
    {
        var history = new[] { new CompletedPlanActivity("listening-coffee-01", "v1", DateTimeOffset.UtcNow) };

        var activity = Assert.Single(_planner.Create("en", [], history, dailyMinutesTarget: 5));

        Assert.Equal(LearningSkill.Vocabulary, activity.Skill);
        Assert.Equal(5, activity.DurationMinutes);
    }

    [Fact]
    public void Full_plan_rotates_speaking_using_participation_history()
    {
        var history = new[] { new CompletedPlanActivity("speaking-repeat-01", "v1", DateTimeOffset.UtcNow) };

        var plan = _planner.Create("en", [], history);

        Assert.Equal("speaking-cafe-01", plan[^1].ActivityCode);
        Assert.DoesNotContain(_planner.Create("en", [], history, 55), item => item.Skill == LearningSkill.Speaking);
    }
}
